import React, { useState } from 'react';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { Button } from 'reend-components';
import { Input } from 'reend-components';

export default function MarketCommentForm({ marketId, onCommentPosted }) {
  const { isAuthenticated } = useStore();
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);
    setError('');
    try {
      await api.post(`/prediction/market/${marketId}/comments`, {
        content: content.trim(),
      });
      setContent('');
      onCommentPosted?.(); // notify parent to refresh list
    } catch (err) {
      setError(err.message || 'Failed to post comment');
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <p className="text-sm text-muted-foreground">
        Please <a href="/login" className="underline">login</a> to comment.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <Input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share your opinion..."
        disabled={loading}
      />
      {error && <p className="text-red-500 text-sm">{error}</p>}
      <Button type="submit" disabled={loading || !content.trim()}>
        {loading ? 'Posting...' : 'Post Comment'}
      </Button>
    </form>
  );
}