import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { uploadAndMatch } from '../services/api';
import { useStore } from '../store';

export const UploadPage: React.FC = () => {
    const [file1, setFile1] = useState<File | null>(null);
    const [file2, setFile2] = useState<File | null>(null);
    const navigate = useNavigate();
    const { setLoading, setResults, setError, isLoading, error } = useStore();

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setFile: (f: File) => void) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file1 || !file2) return;

        setLoading(true);
        setError(null);
        try {
            const data = await uploadAndMatch(file1, file2);
            setResults(data);
            navigate('/results');
        } catch (err: any) {
            console.error("Upload Error:", err);
            setError(err.message || "Upload failed. Please check your files.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">银行流水对账系统</h1>
            <p className="text-gray-600 mb-8">上传两份银行流水文件，系统将自动识别并匹配同一笔交易。</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                {/* File 1 Upload */}
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 transition-colors">
                    <input 
                        type="file" 
                        id="file1" 
                        className="hidden" 
                        accept=".csv,.xlsx,.xls,.pdf"
                        onChange={(e) => handleFileChange(e, setFile1)}
                    />
                    <label htmlFor="file1" className="cursor-pointer flex flex-col items-center">
                        {file1 ? (
                            <>
                                <FileText className="w-12 h-12 text-blue-600 mb-4" />
                                <span className="text-gray-900 font-medium">{file1.name}</span>
                                <span className="text-gray-500 text-sm">{(file1.size / 1024).toFixed(1)} KB</span>
                            </>
                        ) : (
                            <>
                                <Upload className="w-12 h-12 text-gray-400 mb-4" />
                                <span className="text-gray-700 font-medium">上传流水文件 A</span>
                                <span className="text-gray-500 text-sm mt-2">支持 CSV, Excel, PDF</span>
                            </>
                        )}
                    </label>
                </div>

                {/* File 2 Upload */}
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 transition-colors">
                    <input 
                        type="file" 
                        id="file2" 
                        className="hidden" 
                        accept=".csv,.xlsx,.xls,.pdf"
                        onChange={(e) => handleFileChange(e, setFile2)}
                    />
                    <label htmlFor="file2" className="cursor-pointer flex flex-col items-center">
                        {file2 ? (
                            <>
                                <FileText className="w-12 h-12 text-green-600 mb-4" />
                                <span className="text-gray-900 font-medium">{file2.name}</span>
                                <span className="text-gray-500 text-sm">{(file2.size / 1024).toFixed(1)} KB</span>
                            </>
                        ) : (
                            <>
                                <Upload className="w-12 h-12 text-gray-400 mb-4" />
                                <span className="text-gray-700 font-medium">上传流水文件 B</span>
                                <span className="text-gray-500 text-sm mt-2">支持 CSV, Excel, PDF</span>
                            </>
                        )}
                    </label>
                </div>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-6 flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    {error}
                </div>
            )}

            <div className="flex justify-center">
                <Button 
                    size="lg" 
                    onClick={handleUpload} 
                    disabled={!file1 || !file2 || isLoading}
                    className="w-64"
                >
                    {isLoading ? "正在处理..." : "开始匹配"}
                </Button>
            </div>
        </div>
    );
};
