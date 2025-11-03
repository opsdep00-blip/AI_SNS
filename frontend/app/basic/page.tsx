'use client';

import { useState, useEffect } from 'react';

export default function BasicTimelinePage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState<string>('');

  useEffect(() => {
    async function loadPosts() {
      try {
        setDebugInfo('Starting API call...');
        const response = await fetch('http://localhost:8000/api/posts/');
        setDebugInfo(prev => prev + '\nResponse status: ' + response.status);
        
        const data = await response.json();
        setDebugInfo(prev => prev + '\nData received, count: ' + data.count);
        setDebugInfo(prev => prev + '\nResults array length: ' + (data.results ? data.results.length : 'undefined'));
        
        if (data.results) {
          setPosts(data.results);
          setDebugInfo(prev => prev + '\nPosts set to state, length: ' + data.results.length);
        }
      } catch (error) {
        setDebugInfo(prev => prev + '\nError: ' + error);
      } finally {
        setLoading(false);
        setDebugInfo(prev => prev + '\nLoading finished');
      }
    }

    loadPosts();
  }, []);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Basic Timeline Test</h1>
      
      <div className="mb-6 p-4 bg-gray-100 rounded">
        <h2 className="font-semibold">Debug Info:</h2>
        <pre className="text-sm whitespace-pre-wrap">{debugInfo}</pre>
        <p><strong>Posts state length:</strong> {posts.length}</p>
        <p><strong>Loading:</strong> {loading ? 'Yes' : 'No'}</p>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : posts.length === 0 ? (
        <p>No posts found</p>
      ) : (
        <div>
          <h2>Posts ({posts.length}):</h2>
          {posts.map((post, index) => (
            <div key={post.id || index} className="border p-4 mb-2">
              <p><strong>ID:</strong> {post.id}</p>
              <p><strong>Author:</strong> {post.author?.username || 'Unknown'}</p>
              <p><strong>Content:</strong> {post.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}