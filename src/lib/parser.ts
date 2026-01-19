import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { Transaction } from '../types/index';

dayjs.extend(customParseFormat);

// Configuration for header detection and field mapping
const CONFIG = {
    headerKeywords: ["交易日期", "日期", "摘要", "金额", "发生额", "借贷", "账号", "币种", "Date", "Time", "Amount", "对方帐户", "对方账号", "交易时间戳", "注释"],
    timeFormats: [
        "YYYY-MM-DD HH:mm:ss",
        "YYYY/MM/DD HH:mm:ss",
        "YYYY-MM-DD",
        "YYYY/MM/DD",
        "YYYYMMDD",
        "HHmmss",
        "YYYY/MM/DD HHmmss",
        "YYYY-MM-DD-HH.mm.ss.SSSSSS", // 6 digits microseconds
        "YYYY-MM-DD-HH.mm.ss.SSS"    // 3 digits milliseconds
    ]
};

interface BankConfig {
    timeFields: string[];
    dateField?: string;
    timeField?: string;
    amountField: string;
    directionField?: string;
    summaryField: string;
    accountField?: string;
    nameField?: string;
    directionMapping: Record<string, string>;
}

export class StatementParser {
    
    async parseFile(file: File, sourceLabel: string): Promise<Transaction[]> {
        let data: any[] = [];

        if (file.name.endsWith('.csv')) {
            data = await this.readCSV(file);
        } else if (file.name.match(/\.xlsx?$/)) {
            data = await this.readExcel(file);
        } else {
            throw new Error(`Unsupported file format: ${file.name}. Please upload CSV or Excel.`);
        }

        // Normalize Data (Find Header)
        const { headers, rows, headerIndex } = this.normalizeData(data);
        if (!headers || headers.length === 0) {
             throw new Error(`Could not detect a valid header row in ${file.name}.`);
        }

        // Auto-detect Config
        const config = this.detectConfig(headers);
        
        // Extract Transactions
        const transactions: Transaction[] = [];
        rows.forEach((row, idx) => {
            try {
                const tx = this.extractTransaction(row, config, sourceLabel, headerIndex + idx + 2); // +2 for 1-based index & header
                if (tx) transactions.push(tx);
            } catch (e) {
                console.warn(`Skipping row ${idx}:`, e);
            }
        });

        if (transactions.length === 0) {
             // Debug info
             const preview = JSON.stringify(rows.slice(0, 3));
             throw new Error(`No transactions found in ${file.name}. Headers detected: ${headers.join(', ')}. Preview: ${preview}`);
        }

        return transactions;
    }

    private readCSV(file: File): Promise<any[]> {
        return new Promise((resolve, reject) => {
            Papa.parse(file, {
                header: false, // We manually detect header
                skipEmptyLines: true,
                complete: (results) => resolve(results.data),
                error: (err) => reject(err)
            });
        });
    }

    private readExcel(file: File): Promise<any[]> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target?.result as ArrayBuffer);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
                    resolve(jsonData);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    }

    private normalizeData(data: any[]): { headers: string[], rows: any[], headerIndex: number } {
        // 0. Check if first row is already header (e.g. PapaParse auto header)
        // PapaParse without header:true returns array of arrays.
        // If XLSX sheet_to_json header:1 returns array of arrays.
        
        // Search for header row
        for (let i = 0; i < Math.min(20, data.length); i++) {
            const row = data[i];
            if (!Array.isArray(row)) continue;
            
            // Clean and join row to string for keyword search
            const rowStr = row.map(cell => String(cell).trim()).join(' ');
            
            if (CONFIG.headerKeywords.some(k => rowStr.includes(k))) {
                // Found header
                // Clean headers
                const headers = row.map(h => String(h).trim());
                // Data is everything after this row
                const rows = data.slice(i + 1);
                
                // Convert rows to objects keyed by header
                const objectRows = rows.map(r => {
                    const obj: any = {};
                    headers.forEach((h, idx) => {
                        obj[h] = r[idx];
                    });
                    return obj;
                });

                return { headers, rows: objectRows, headerIndex: i };
            }
        }
        
        // Fallback: If no header keyword found, maybe the file has no header row or keywords mismatch?
        // But for this app, we require header keywords to map fields.
        // Let's try to see if the first row is a header? 
        // No, dangerous. Better to fail and ask user to check file.
        
        // Debugging help
        console.warn("Header detection failed. First 5 rows:", data.slice(0, 5));
        
        return { headers: [], rows: [], headerIndex: -1 };
    }

    private detectConfig(columns: string[]): BankConfig {
        const strCols = columns.map(c => String(c));

        // Time Detection
        const dateCol = strCols.find(c => c.includes('日期') || c.includes('Date'));
        const timeCol = strCols.find(c => c.includes('时间') || c.includes('Time'));
        const timestampCol = strCols.find(c => c.includes('时间戳'));
        
        let timeFields: string[] = [];
        let dateField: string | undefined;
        let timeField: string | undefined;

        if (timestampCol) {
            timeFields = [timestampCol];
        } else if (dateCol && timeCol && dateCol !== timeCol) {
            dateField = dateCol;
            timeField = timeCol;
        } else {
            const combined = strCols.find(c => 
                c.includes('时间') || c.includes('日期') || c.includes('Date') || c.includes('Time')
            ) || "交易时间";
            timeFields = [combined];
        }
        
        // Debug config detection
        console.log("Detected Time Fields:", timeFields);

        return {
            timeFields,
            dateField,
            timeField,
            amountField: strCols.find(c => ["金额", "发生额", "交易额", "Amount"].some(k => c.includes(k))) || "发生额",
            directionField: strCols.find(c => ["借贷", "收支", "标志", "Direction"].some(k => c.includes(k))),
            summaryField: strCols.find(c => ["摘要", "用途", "备注", "注释", "说明", "Summary"].some(k => c.includes(k))) || "摘要",
            accountField: strCols.find(c => ["对方账号", "对方帐户", "账号", "卡号", "Account"].some(k => c.includes(k))),
            nameField: strCols.find(c => ["对方户名", "户名", "名称", "Name"].some(k => c.includes(k))),
            directionMapping: { "借": "OUT", "贷": "IN", "支出": "OUT", "收入": "IN", "Debit": "OUT", "Credit": "IN" }
        };
    }

    private extractTransaction(row: any, config: BankConfig, sourceLabel: string, rowIndex: number): Transaction | null {
        // 1. Time
        let tradeTime: string | null = null;
        let timeStr = "";

        if (config.dateField && config.timeField) {
            const d = String(row[config.dateField] || "").trim();
            let t = String(row[config.timeField] || "").trim();
            // HHmmss fix
            if (t.length === 6 && !isNaN(Number(t))) {
                t = `${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4)}`;
            }
            timeStr = `${d} ${t}`;
        } else if (config.timeFields.length > 0) {
            timeStr = String(row[config.timeFields[0]] || "").trim().replace(/\t/g, '');
        }
        
        // Debug time parsing
        // console.log("Parsing time:", timeStr);

        if (timeStr) {
            // Special handling for the weird format with 6-digit microseconds (dayjs might struggle)
            // Example: 2003-12-25-14.11.03.853108
            // Regex match: YYYY-MM-DD-HH.mm.ss.SSSSSS
            const weirdFormatRegex = /^(\d{4}-\d{2}-\d{2}-\d{2}\.\d{2}\.\d{2})\.(\d{6})$/;
            const match = timeStr.match(weirdFormatRegex);
            if (match) {
                // Truncate to 3 digits (milliseconds)
                const prefix = match[1];
                const micro = match[2];
                const milli = micro.substring(0, 3);
                // Reconstruct to standard ISO-like: YYYY-MM-DD HH:mm:ss.SSS
                // Replace first '-' after DD with space, and dots in time with colons
                // Actually, let's just make it compatible with one of our formats or standard ISO
                // Original: 2003-12-25-14.11.03.853
                // Let's use custom format "YYYY-MM-DD-HH.mm.ss.SSS"
                timeStr = `${prefix}.${milli}`;
            }

            // Try formats
            for (const fmt of CONFIG.timeFormats) {
                const dt = dayjs(timeStr, fmt, true); // Strict parsing
                if (dt.isValid()) {
                    tradeTime = dt.toISOString();
                    break;
                }
            }
            // Fallback: loose parsing
            if (!tradeTime) {
                const dt = dayjs(timeStr);
                if (dt.isValid()) tradeTime = dt.toISOString();
            }
        }

        if (!tradeTime) {
             // console.warn(`Row ${rowIndex}: Invalid time ${timeStr}`);
             return null;
        }

        // 2. Amount & Direction
        let amount = 0;
        let direction: "IN" | "OUT" = "OUT";
        
        let rawAmount = 0;
        const amountStr = String(row[config.amountField] || "").replace(/[,¥\t]/g, '').trim();
        if (amountStr) rawAmount = parseFloat(amountStr);
        if (isNaN(rawAmount)) rawAmount = 0;

        let mappedDirection = null;
        if (config.directionField) {
            const dirVal = String(row[config.directionField] || "").trim();
            mappedDirection = config.directionMapping[dirVal];
            if (!mappedDirection) {
                if (dirVal.includes("借") || dirVal.includes("支出")) mappedDirection = "OUT";
                if (dirVal.includes("贷") || dirVal.includes("收入")) mappedDirection = "IN";
            }
        }

        if (mappedDirection) {
            direction = mappedDirection as "IN" | "OUT";
            amount = Math.abs(rawAmount);
            if (direction === "OUT") amount = -amount;
        } else {
            // Sign inference
            if (rawAmount < 0) {
                amount = rawAmount;
                direction = "OUT";
            } else if (rawAmount > 0) {
                amount = rawAmount;
                direction = "IN";
            } else {
                 amount = rawAmount; // 0
                 // If 0, default to OUT or whatever, but maybe check Income/Outcome columns?
                 // For MVP assuming Amount field + Sign or Direction field.
            }
        }

        // 3. Other fields
        const summary = config.summaryField ? String(row[config.summaryField] || "").trim() : "";
        const counterpartyAccount = config.accountField ? String(row[config.accountField] || "").trim() : "";
        const counterpartyName = config.nameField ? String(row[config.nameField] || "").trim() : "";

        return {
            id: `${sourceLabel}-${rowIndex}-${Math.random().toString(36).substr(2, 9)}`,
            source_file: sourceLabel,
            trade_time: tradeTime,
            amount: amount,
            currency: "CNY", // Default
            direction,
            summary,
            counterparty_account: counterpartyAccount,
            counterparty_name: counterpartyName,
            raw_data: row,
            source_row_index: rowIndex
        };
    }
}
