'use client';

import { useState, useEffect } from 'react';

export default function SimpleTestPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [apiResponse, setApiResponse] = useState<any>(null);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        setIsLoading(true);
        console.log('=== Fetching posts from:', process.env.NEXT_PUBLIC_API_URL);
        
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/posts/`);
        console.log('=== Response status:', response.status);
        
        const data = await response.json();
        console.log('=== Raw API data:', data);
        setApiResponse(data);
        
        if (data.results && Array.isArray(data.results)) {
          console.log('=== Setting posts:', data.results.length, 'items');
          setPosts(data.results);
        } else {
          console.log('=== No results found');
          setError('No results field found in API response');
        }
      } catch (err) {
        console.error('=== Error:', err);
        setError(String(err));
      } finally {
        setIsLoading(false);
      }
    };

    fetchPosts();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-2xl font-bold mb-4">Simple Test Page</h1>
      
      <div className="mb-4 p-4 bg-white rounded shadow">
        <h2 className="font-semibold">Status:</h2>
        <p>Loading: {isLoading ? 'Yes' : 'No'}</p>
        <p>Error: {error || 'None'}</p>
        <p>Posts count: {posts.length}</p>
        <p>API URL: {process.env.NEXT_PUBLIC_API_URL}</p>
      </div>

      {apiResponse && (
        <div className="mb-4 p-4 bg-blue-50 rounded">
          <h2 className="font-semibold">Raw API Response:</h2>
          <pre className="text-xs overflow-auto">{JSON.stringify(apiResponse, null, 2)}</pre>
        </div>
      )}

      <div className="space-y-4">
        {posts.map(post => (
          <div key={post.id} className="p-4 bg-white rounded shadow">
            <h3 className="font-semibold">{post.author.username}</h3>
            <p>{post.content}</p>
            <small className="text-gray-500">ID: {post.id}</small>
          </div>
        ))}
      </div>
    </div>
  );
}