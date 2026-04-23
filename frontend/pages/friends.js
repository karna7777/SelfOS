import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';

export default function Friends() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [friends, setFriends] = useState([]);
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('friends'); // 'friends', 'requests', 'add'
  const router = useRouter();

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [friendsRes, receivedRes, sentRes] = await Promise.all([
        api.get('/friends/list'),
        api.get('/friends/requests/received'),
        api.get('/friends/requests/sent')
      ]);
      
      setFriends(friendsRes.data);
      setReceivedRequests(receivedRes.data);
      setSentRequests(sentRes.data);
    } catch (error) {
      console.error('Failed to load friends data:', error);
    } finally {
      setLoading(false);
    }
  };

  const searchUsers = async () => {
    if (searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    
    try {
      const { data } = await api.get(`/friends/search?query=${encodeURIComponent(searchQuery)}`);
      setSearchResults(data);
    } catch (error) {
      console.error('Search failed:', error);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery) searchUsers();
    }, 500);
    
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const sendRequest = async (receiverId) => {
    try {
      await api.post('/friends/request', { receiverId });
      alert('Friend request sent! ✅');
      loadAllData();
      setSearchResults([]);
      setSearchQuery('');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to send request');
    }
  };

  const acceptRequest = async (requestId) => {
    try {
      await api.patch(`/friends/request/${requestId}/accept`);
      alert('Friend added! 🎉');
      loadAllData();
    } catch (error) {
      alert('Failed to accept request');
    }
  };

  const declineRequest = async (requestId) => {
    try {
      await api.patch(`/friends/request/${requestId}/decline`);
      loadAllData();
    } catch (error) {
      alert('Failed to decline request');
    }
  };

  const removeFriend = async (friendId) => {
    if (!confirm('Remove this friend?')) return;
    
    try {
      await api.delete(`/friends/${friendId}`);
      alert('Friend removed');
      loadAllData();
    } catch (error) {
      alert('Failed to remove friend');
    }
  };

  const compareWithFriend = (friendId) => {
    router.push(`/compare/${friendId}`);
  };

  return (
    <Layout>
      <div className="space-y-8 w-full">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div>
            <h1 className="text-4xl md:text-5xl font-bold mb-2 drop-shadow-lg">
              <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                GWF - Grow With Friends
              </span>
            </h1>
            <p className="text-sm md:text-lg text-gray-300 flex items-center gap-2">
              <span className="text-lg md:text-2xl">🌱</span>
              Grow with friends, achieve together
            </p>
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex gap-3 border-b border-white/10 pb-2"
        >
          {[
            { id: 'friends', label: 'Friends', icon: '👥', count: friends.length },
            { id: 'requests', label: 'Requests', icon: '📬', count: receivedRequests.length },
            { id: 'add', label: 'Add Friend', icon: '➕' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 ${
                activeTab === tab.id 
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg' 
                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-2 px-2 py-0.5 bg-white/20 rounded-full text-xs">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </motion.div>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
          </div>
        )}

        {/* Friends Tab */}
        {!loading && activeTab === 'friends' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {friends.length === 0 ? (
              <div className="card text-center py-20">
                <div className="text-6xl mb-4">🌱</div>
                <h3 className="text-xl font-bold text-gray-300 mb-2">No friends yet</h3>
                <p className="text-gray-500 mb-6">Start by adding friends to grow together!</p>
                <button
                  onClick={() => setActiveTab('add')}
                  className="btn-primary"
                >
                  Add Your First Friend
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {friends.map((friend, i) => (
                  <motion.div
                    key={friend._id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="card group relative overflow-hidden hover:border-purple-500/50 transition-all duration-300"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-2xl font-bold text-white shadow-lg">
                          {friend.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-100">{friend.name}</h3>
                          <p className="text-sm text-gray-500">{friend.email}</p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => compareWithFriend(friend._id)}
                          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
                        >
                          🌱 Grow Together
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => removeFriend(friend._id)}
                          className="px-4 py-2 bg-red-500/20 text-red-400 rounded-xl text-sm font-semibold hover:bg-red-500/30 transition-all"
                        >
                          ✕ Remove
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Requests Tab */}
        {!loading && activeTab === 'requests' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Received Requests */}
            <div>
              <h2 className="text-xl font-bold text-gray-300 mb-4 flex items-center gap-2">
                <span>📥</span> Received Requests ({receivedRequests.length})
              </h2>
              {receivedRequests.length === 0 ? (
                <div className="card text-center py-12">
                  <p className="text-gray-500">No pending requests</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {receivedRequests.map((request, i) => (
                    <motion.div
                      key={request._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="card flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-600 to-emerald-600 flex items-center justify-center text-xl font-bold text-white">
                          {request.senderId?.name?.charAt(0).toUpperCase() || '?'}
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-100">{request.senderId?.name || 'Unknown'}</h3>
                          <p className="text-sm text-gray-500">{request.senderId?.email || ''}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => acceptRequest(request._id)}
                          className="px-4 py-2 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-500 transition-all"
                        >
                          ✓ Accept
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => declineRequest(request._id)}
                          className="px-4 py-2 bg-red-500/20 text-red-400 rounded-xl font-semibold hover:bg-red-500/30 transition-all"
                        >
                          ✕ Decline
                        </motion.button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Sent Requests */}
            <div>
              <h2 className="text-xl font-bold text-gray-300 mb-4 flex items-center gap-2">
                <span>📤</span> Sent Requests ({sentRequests.length})
              </h2>
              {sentRequests.length === 0 ? (
                <div className="card text-center py-12">
                  <p className="text-gray-500">No sent requests</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sentRequests.map((request, i) => (
                    <motion.div
                      key={request._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="card flex items-center justify-between opacity-70"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-xl font-bold text-white">
                          {request.receiverId?.name?.charAt(0).toUpperCase() || '?'}
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-100">{request.receiverId?.name || 'Unknown'}</h3>
                          <p className="text-sm text-gray-500">{request.receiverId?.email || ''}</p>
                        </div>
                      </div>
                      <span className="px-4 py-2 bg-yellow-500/20 text-yellow-400 rounded-xl text-sm font-semibold">
                        ⏳ Pending
                      </span>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Add Friend Tab */}
        {!loading && activeTab === 'add' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto"
          >
            <div className="card">
              <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <span>🔍</span> Find Friends
              </h2>
              
              <div className="mb-6">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or email..."
                  className="input text-lg"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Search Results</h3>
                  {searchResults.map((user, i) => (
                    <motion.div
                      key={user._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-xl font-bold text-white">
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-100">{user.name}</h3>
                          <p className="text-sm text-gray-500">{user.email}</p>
                        </div>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => sendRequest(user._id)}
                        className="px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all"
                      >
                        ➕ Add Friend
                      </motion.button>
                    </motion.div>
                  ))}
                </div>
              )}

              {searchQuery.length >= 2 && searchResults.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                  No users found matching "{searchQuery}"
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
