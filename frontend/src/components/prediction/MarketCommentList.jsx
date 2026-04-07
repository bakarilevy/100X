import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardBody } from 'reend-components';
import MarketCommentForm from './MarketCommentForm';
import { formatDistanceToNow } from 'date-fns';

export default function MarketCommentList({ marketId }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchComments = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/prediction/market/${marketId}/comments?limit=50`);
      setComments(res.comments || []);
    } catch (err) {
      setError(err.message || 'Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [marketId]);

  const handleCommentPosted = () => {
    fetchComments(); // refresh list
  };

  if (loading) return <p>Loading comments...</p>;
  if (error) return <p className="text-red-500">{error}</p>;

  return (
    <div className="space-y-4">
      <MarketCommentForm marketId={marketId} onCommentPosted={handleCommentPosted} />
      <div className="space-y-3">
        {comments.length === 0 ? (
          <p className="text-muted-foreground">No comments yet. Be the first!</p>
        ) : (
          comments.map((comment) => (
            <Card key={comment.id}>
              <CardBody>
                <div className="flex justify-between items-start">
                  <p className="text-sm font-mono">
                    {comment.user?.walletAddress?.slice(0, 6)}...{comment.user?.walletAddress?.slice(-4)}
                  </p>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                  </span>
                </div>
                <p className="mt-1">{comment.content}</p>
              </CardBody>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}