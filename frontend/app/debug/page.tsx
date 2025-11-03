'use client';

import { useState, useEffect } from 'react';
import { postsApi } from '@/lib/api';

export default function DebugPage() {
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const fetchDebugData = async () => {
      try {
        console.log('Debug page: fetching posts...');
        const response = await postsApi.getPosts();
        console.log('Debug page: response received:', response);
        setDebugInfo({
          response,
          dataType: typeof response.data,
          isArray: Array.isArray(response.data),
          dataLength: response.data ? response.data.length : 'N/A',
          rawData: response.data
        });
      } catch (err) {
        console.error('Debug page: error:', err);
        setError(String(err));
      }
    };

    fetchDebugData();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-2xl font-bold mb-4">API Debug Page</h1>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          Error: {error}
        </div>
      )}
      
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">API Response Debug Info:</h2>
        <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
          {JSON.stringify(debugInfo, null, 2)}
        </pre>
      </div>
    </div>
  );
}