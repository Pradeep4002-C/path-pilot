import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone,
  Video,
  VideoOff,
  PhoneOff,
  Copy,
  Check,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MessageSquare,
  Users,
  Settings,
  MoreVertical,
  Hand,
  Grid3x3,
  User,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Shield,
  Wifi,
  WifiOff,
  Clock,
  Download,
  Upload,
  Activity,
  X,
} from 'lucide-react';
import { socket } from '../lib/socket';
import { useAuthStore } from '../store/useAuthStore';

// Public STUN servers. Two participants on the same network/simple NATs can
// connect with STUN alone. A TURN server would be required for restrictive
// NATs/firewalls to relay media (see the final report for this limitation).
const servers = {
  iceServers: [
    {
      urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'],
    },
  ],
  iceCandidatePoolSize: 10,
};

const VideoCall = () => {
  const authUser = useAuthStore((state) => state.authUser);

  // State management
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callId, setCallId] = useState('');
  const [callStatus, setCallStatus] = useState('idle');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid or speaker
  const [connectionQuality, setConnectionQuality] = useState('excellent');
  const [callDuration, setCallDuration] = useState(0);
  const [handRaised, setHandRaised] = useState(false);
  const [remoteHandRaised, setRemoteHandRaised] = useState(false);
  const [remoteMuted, setRemoteMuted] = useState(false);
  const [remoteVideoEnabled, setRemoteVideoEnabled] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isHoveringControls, setIsHoveringControls] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [userName, setUserName] = useState(authUser?.fullName || '');
  const [remoteUser, setRemoteUser] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const containerRef = useRef(null);
  const callTimerRef = useRef(null);

  // Refs that the signalling handlers read so they never see stale closures.
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const roomIdRef = useRef('');
  const pendingCandidatesRef = useRef([]);
  const isOffererRef = useRef(false);

  // Call duration timer
  useEffect(() => {
    if (callStatus === 'connected') {
      callTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
      setCallDuration(0);
    }
    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [callStatus]);

  // Format call duration
  const formatDuration = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Monitor connection quality
  useEffect(() => {
    if (callStatus !== 'connected') return;
    const interval = setInterval(async () => {
      const peer = pcRef.current;
      if (!peer) return;
      try {
        const stats = await peer.getStats();
        stats.forEach(report => {
          if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
            const packetsLost = report.packetsLost || 0;
            const packetsReceived = report.packetsReceived || 1;
            const lossRate = packetsLost / packetsReceived;

            if (lossRate > 0.1) setConnectionQuality('poor');
            else if (lossRate > 0.05) setConnectionQuality('fair');
            else setConnectionQuality('excellent');
          }
        });
      } catch {
        /* stats unavailable – keep last known quality */
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [callStatus]);

  const ensureSocket = useCallback(() => {
    if (!socket.connected) socket.connect();
    return socket;
  }, []);

  // Build a fresh RTCPeerConnection wired to the live local media and to the
  // signalling channel. Both the caller and the callee use this.
  const createPeerConnection = useCallback(() => {
    const existing = pcRef.current;
    if (existing && existing.signalingState !== 'closed') return existing;

    const peer = new RTCPeerConnection(servers);
    pcRef.current = peer;

    const remote = remoteStreamRef.current || new MediaStream();
    remoteStreamRef.current = remote;
    setRemoteStream(remote);

    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    }

    peer.ontrack = (event) => {
      const target = remoteStreamRef.current;
      const [incoming] = event.streams || [];
      if (incoming) {
        incoming.getTracks().forEach((track) => {
          if (!target.getTracks().some((t) => t.id === track.id)) target.addTrack(track);
        });
      } else if (event.track) {
        target.addTrack(event.track);
      }
      const el = remoteVideoRef.current;
      if (el && el.srcObject !== target) {
        el.srcObject = target;
        const p = el.play?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    };

    peer.onicecandidate = (event) => {
      if (event.candidate && roomIdRef.current) {
        socket.emit('signal', {
          roomId: roomIdRef.current,
          type: 'ice-candidate',
          data: event.candidate.toJSON(),
        });
      }
    };

    peer.onconnectionstatechange = () => {
      const state = peer.connectionState;
      if (state === 'connected') {
        setCallStatus('connected');
        setError('');
      } else if (state === 'failed') {
        setError('The call connection failed. Please end the call and try again.');
      } else if (state === 'disconnected') {
        setError('Connection interrupted. Trying to reconnect…');
      }
    };

    return peer;
  }, []);

  const emitMediaState = useCallback((audioEnabled, videoEnabled) => {
    if (socket.connected && roomIdRef.current) {
      socket.emit('media-state', { isAudioEnabled: audioEnabled, isVideoEnabled: videoEnabled });
    }
  }, []);

  // Signalling event wiring. Registered once; handlers only read refs/setters.
  useEffect(() => {
    const s = socket;

    const flush = (peer) => {
      const pending = pendingCandidatesRef.current;
      pendingCandidatesRef.current = [];
      pending.forEach((candidate) => {
        peer.addIceCandidate(candidate).catch(() => {});
      });
    };

    const onConnectError = (err) => {
      if (err && err.message === 'UNAUTHORIZED') {
        setError('Your session has expired. Please log in again.');
      } else {
        setError('Could not reach the call server. Please check your connection.');
      }
    };

    const onPeerJoined = async ({ user } = {}) => {
      if (user) setRemoteUser(user);
      const peer = pcRef.current;
      if (!peer || peer.signalingState === 'closed') return;
      // Only the participant who created the room makes the offer, so the two
      // sides never both try to be the offerer.
      if (!isOffererRef.current) return;
      try {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        s.emit('signal', {
          roomId: roomIdRef.current,
          type: 'offer',
          data: { type: offer.type, sdp: offer.sdp },
        });
      } catch {
        setError('Failed to start the call.');
      }
    };

    const onSignal = async ({ type, data } = {}) => {
      const peer = pcRef.current;
      if (!peer) return;
      try {
        if (type === 'offer') {
          await peer.setRemoteDescription(new RTCSessionDescription(data));
          flush(peer);
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          s.emit('signal', {
            roomId: roomIdRef.current,
            type: 'answer',
            data: { type: answer.type, sdp: answer.sdp },
          });
        } else if (type === 'answer') {
          if (peer.signalingState !== 'have-local-offer') return;
          await peer.setRemoteDescription(new RTCSessionDescription(data));
          flush(peer);
        } else if (type === 'ice-candidate') {
          const candidate = new RTCIceCandidate(data);
          if (peer.remoteDescription && peer.remoteDescription.type) {
            await peer.addIceCandidate(candidate);
          } else {
            pendingCandidatesRef.current.push(candidate);
          }
        }
      } catch (e) {
        console.error('Signalling error:', e);
        setError('Call negotiation failed. Please try again.');
      }
    };

    const onPeerLeft = () => {
      pendingCandidatesRef.current = [];
      const peer = pcRef.current;
      if (peer) {
        try { peer.close(); } catch { /* already closed */ }
      }
      pcRef.current = null;
      remoteStreamRef.current = null;
      setRemoteStream(null);
      setRemoteUser(null);
      setRemoteMuted(false);
      setRemoteVideoEnabled(true);
      setRemoteHandRaised(false);
      setChatMessages([]);
      setCallId('');
      roomIdRef.current = '';
      if (localStreamRef.current) {
        setCallStatus('ready');
        setShowJoinModal(false);
        setError('The other participant left the call.');
      } else {
        setCallStatus('idle');
      }
    };

    const onMediaState = ({ isAudioEnabled: audio, isVideoEnabled: video } = {}) => {
      setRemoteMuted(!audio);
      setRemoteVideoEnabled(!!video);
    };

    const onHandRaise = ({ raised } = {}) => setRemoteHandRaised(!!raised);

    const onChatMessage = ({ text, user, sentAt } = {}) => {
      if (typeof text !== 'string') return;
      const at = sentAt || Date.now();
      const message = {
        id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
        text,
        sender: user?.fullName || 'Remote User',
        self: false,
        timestamp: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, message]);
    };

    s.on('peer-joined', onPeerJoined);
    s.on('signal', onSignal);
    s.on('peer-left', onPeerLeft);
    s.on('media-state', onMediaState);
    s.on('hand-raise', onHandRaise);
    s.on('chat-message', onChatMessage);
    s.on('connect_error', onConnectError);

    return () => {
      s.off('peer-joined', onPeerJoined);
      s.off('signal', onSignal);
      s.off('peer-left', onPeerLeft);
      s.off('media-state', onMediaState);
      s.off('hand-raise', onHandRaise);
      s.off('chat-message', onChatMessage);
      s.off('connect_error', onConnectError);
    };
  }, []);

  // Release everything when the participant leaves the page.
  useEffect(() => {
    return () => {
      if (roomIdRef.current && socket.connected) {
        socket.emit('leave-room', { roomId: roomIdRef.current });
      }
      if (socket.connected) socket.disconnect();
      if (pcRef.current) {
        try { pcRef.current.close(); } catch { /* already closed */ }
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
  }, []);

  const handleMediaError = (err) => {
    const name = err?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      setError('Camera and microphone access was denied. Please allow access in your browser settings and try again.');
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      setError('No camera or microphone was found on this device.');
    } else if (name === 'NotReadableError' || name === 'TrackStartError') {
      setError('Your camera or microphone is already in use by another application.');
    } else if (name === 'OverconstrainedError') {
      setError('The selected camera does not support the requested settings.');
    } else {
      setError('Could not access camera and microphone. Please check your permissions.');
    }
    setCallStatus('idle');
  };

  const startWebcam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Your browser does not support camera and microphone access.');
      return;
    }
    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      localStreamRef.current = stream;
      setLocalStream(stream);

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      setRemoteStream(remote);

      setIsVideoEnabled(true);
      setIsAudioEnabled(true);
      setCallStatus('ready');
      setShowJoinModal(true);
      ensureSocket();
    } catch (err) {
      console.error("Error accessing media devices:", err);
      handleMediaError(err);
    }
  };

  const emitWithAck = (s, event, payload) =>
    new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };
      s.timeout(8000).emit(event, payload, (err, res) => {
        if (err) done({ ok: false, error: 'TIMEOUT' });
        else done(res);
      });
    });

  const createCall = async () => {
    if (!localStreamRef.current) {
      setError('Please allow camera and microphone access first.');
      return;
    }
    try {
      setError('');
      setCallStatus('connecting');
      const s = ensureSocket();
      const res = await emitWithAck(s, 'create-room', {});
      if (!res?.ok) {
        setError('Failed to create call. Please try again.');
        setCallStatus('ready');
        return;
      }
      roomIdRef.current = res.roomId;
      setCallId(res.roomId);
      isOffererRef.current = true;
      pendingCandidatesRef.current = [];
      createPeerConnection();
      setShowJoinModal(false);
      // The offer is sent once the other participant joins (see peer-joined).
    } catch (err) {
      console.error('Error creating call:', err);
      setError('Failed to create call. Please try again.');
      setCallStatus('ready');
    }
  };

  const answerCall = async () => {
    if (!localStreamRef.current) {
      setError('Please allow camera and microphone access first.');
      return;
    }
    const id = (callId || '').trim();
    if (!id) {
      setError('Please enter a Meeting ID');
      return;
    }
    try {
      setError('');
      setCallStatus('connecting');
      const s = ensureSocket();
      const res = await emitWithAck(s, 'join-room', { roomId: id });
      if (!res?.ok) {
        if (res?.error === 'ROOM_FULL') setError('This call already has two participants.');
        else if (res?.error === 'INVALID_ROOM') setError('That Meeting ID is not valid.');
        else setError('Call not found. Please check the Meeting ID.');
        setCallStatus('ready');
        return;
      }
      roomIdRef.current = id;
      isOffererRef.current = false;
      pendingCandidatesRef.current = [];
      if (Array.isArray(res.peers) && res.peers[0]) setRemoteUser(res.peers[0]);
      createPeerConnection();
      setShowJoinModal(false);
      // Await the host's offer (see the signal handler).
    } catch (err) {
      console.error('Error answering call:', err);
      setError('Failed to join call. Please try again.');
      setCallStatus('ready');
    }
  };

  const endCall = () => {
    if (roomIdRef.current && socket.connected) {
      socket.emit('leave-room', { roomId: roomIdRef.current });
    }
    roomIdRef.current = '';
    if (socket.connected) socket.disconnect();

    if (pcRef.current) {
      try { pcRef.current.close(); } catch { /* already closed */ }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }

    pendingCandidatesRef.current = [];
    remoteStreamRef.current = null;
    setRemoteStream(null);
    setCallStatus('idle');
    setCallId('');
    setIsScreenSharing(false);
    setShowChat(false);
    setShowParticipants(false);
    setChatMessages([]);
    setRemoteUser(null);
    setRemoteMuted(false);
    setRemoteVideoEnabled(true);
    setRemoteHandRaised(false);
    setHandRaised(false);
    setIsAudioEnabled(true);
    setIsVideoEnabled(true);
    setError('');
  };

  const toggleVideo = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach(track => {
      track.enabled = !track.enabled;
    });
    const videoEnabled = stream.getVideoTracks().every(t => t.enabled);
    const audioEnabled = stream.getAudioTracks().every(t => t.enabled);
    setIsVideoEnabled(videoEnabled);
    emitMediaState(audioEnabled, videoEnabled);
  };

  const toggleAudio = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach(track => {
      track.enabled = !track.enabled;
    });
    const audioEnabled = stream.getAudioTracks().every(t => t.enabled);
    const videoEnabled = stream.getVideoTracks().every(t => t.enabled);
    setIsAudioEnabled(audioEnabled);
    emitMediaState(audioEnabled, videoEnabled);
  };

  const stopScreenShare = useCallback(async () => {
    const peer = pcRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream) {
      setIsScreenSharing(false);
      return;
    }
    const videoTrack = stream.getVideoTracks()[0];
    const sender = peer.getSenders().find(s => s.track?.kind === 'video');
    if (sender && videoTrack) await sender.replaceTrack(videoTrack);
    setIsScreenSharing(false);
  }, []);

  const toggleScreenShare = async () => {
    const peer = pcRef.current;
    if (!peer) return;
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];

        const sender = peer.getSenders().find(s => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        }

        screenTrack.onended = () => {
          stopScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.error("Error sharing screen:", err);
        if (err?.name !== 'AbortError') {
          setError('Screen sharing was cancelled or is not available on this device.');
        }
      }
    } else {
      await stopScreenShare();
    }
  };

  const copyCallId = () => {
    navigator.clipboard.writeText(callId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      containerRef.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
    setIsFullscreen(!isFullscreen);
  };

  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    if (socket.connected && roomIdRef.current) {
      socket.emit('hand-raise', { raised: next });
    }
  };

  const sendMessage = () => {
    const text = newMessage.trim();
    if (!text) return;
    const at = Date.now();
    const message = {
      id: `${at}-local`,
      text,
      sender: userName || authUser?.fullName || 'You',
      self: true,
      timestamp: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setChatMessages((prev) => [...prev, message]);
    setNewMessage('');
    if (socket.connected && roomIdRef.current) {
      socket.emit('chat-message', { text });
    }
  };

  const getConnectionIcon = () => {
    if (connectionQuality === 'excellent') return <Wifi className="w-4 h-4 text-green-500" />;
    if (connectionQuality === 'fair') return <Activity className="w-4 h-4 text-yellow-500" />;
    return <WifiOff className="w-4 h-4 text-red-500" />;
  };

  return (
    <div 
      ref={containerRef}
      className={`min-h-screen transition-colors duration-500 ${
        isDarkMode ? 'bg-gray-900' : 'bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50'
      }`}
    >
      {/* Modern Header */}
      <div className={`fixed top-0 left-0 right-0 z-50 backdrop-blur-xl border-b transition-all ${
        isDarkMode 
          ? 'bg-gray-900/80 border-gray-800' 
          : 'bg-white/80 border-gray-200'
      }`}>
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 rounded-xl flex items-center justify-center shadow-lg">
                  <Video className="w-6 h-6 text-white" />
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
              </div>
              <div>
                <h1 className={`text-xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent`}>
                  PathPilot Video
                </h1>
                <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  Professional Video Conferencing
                </p>
              </div>
            </div>

            {/* Call Info */}
            {callStatus === 'connected' && (
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  {getConnectionIcon()}
                  <span className={`text-sm font-medium capitalize ${
                    isDarkMode ? 'text-gray-300' : 'text-gray-700'
                  }`}>
                    {connectionQuality}
                  </span>
                </div>
                
                <div className="flex items-center gap-2">
                  <Clock className={`w-4 h-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  <span className={`text-sm font-mono font-medium ${
                    isDarkMode ? 'text-gray-300' : 'text-gray-700'
                  }`}>
                    {formatDuration(callDuration)}
                  </span>
                </div>
              </div>
            )}

            {/* Dark Mode Toggle */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-2 rounded-xl transition-all ${
                isDarkMode 
                  ? 'bg-gray-800 text-yellow-400 hover:bg-gray-700' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {isDarkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 animate-slideDown">
          <div className="bg-red-500 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 max-w-md">
            <Shield className="w-5 h-5 flex-shrink-0" />
            <p className="font-medium">{error}</p>
            <button onClick={() => setError('')} className="ml-auto hover:bg-red-600 p-1 rounded-lg">
              <Check className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="pt-24 pb-28 px-4 max-w-7xl mx-auto">
        {/* Video Grid */}
        <div className={`relative ${
          viewMode === 'grid' 
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-6' 
            : 'flex flex-col gap-4'
        }`}>
          {/* Remote Video (Main) */}
          <div className={`relative group ${
            viewMode === 'speaker' ? 'order-1' : ''
          } ${
            callStatus === 'connected' && viewMode === 'speaker' 
              ? 'lg:col-span-2 aspect-video' 
              : 'aspect-video'
          }`}>
            <div className={`relative w-full h-full rounded-3xl overflow-hidden shadow-2xl border-4 transition-all ${
              callStatus === 'connected'
                ? 'border-green-500 ring-4 ring-green-500/30'
                : isDarkMode
                ? 'border-gray-800'
                : 'border-gray-200'
            }`}>
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={`w-full h-full object-cover ${
                  !remoteStream || callStatus !== 'connected' || !remoteVideoEnabled ? 'hidden' : ''
                }`}
              />
              
              {/* Remote Video Placeholder */}
              {(!remoteStream || callStatus !== 'connected' || !remoteVideoEnabled) && (
                <div className={`absolute inset-0 flex flex-col items-center justify-center ${
                  isDarkMode 
                    ? 'bg-gradient-to-br from-gray-800 to-gray-900' 
                    : 'bg-gradient-to-br from-gray-100 to-gray-200'
                }`}>
                  <div className="relative">
                    <div className={`w-32 h-32 rounded-full flex items-center justify-center ${
                      isDarkMode ? 'bg-gray-700' : 'bg-white'
                    } shadow-xl`}>
                      <User className={`w-16 h-16 ${
                        isDarkMode ? 'text-gray-500' : 'text-gray-400'
                      }`} />
                    </div>
                    {callStatus === 'connecting' && (
                      <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin"></div>
                    )}
                  </div>
                  <p className={`mt-6 text-xl font-semibold ${
                    isDarkMode ? 'text-gray-300' : 'text-gray-700'
                  }`}>
                    {callStatus === 'connected' && !remoteVideoEnabled
                      ? 'Camera Off'
                      : callStatus === 'connecting'
                      ? 'Connecting...'
                      : 'Waiting for participant'}
                  </p>
                  {callStatus === 'connecting' && (
                    <div className="flex gap-2 mt-4">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                  )}
                </div>
              )}

              {/* Remote User Info Overlay */}
              {callStatus === 'connected' && (
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-3 backdrop-blur-xl bg-black/50 px-4 py-3 rounded-xl">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold">{(remoteUser?.fullName || 'R').charAt(0).toUpperCase()}</span>
                    </div>
                    <div>
                      <p className="text-white font-semibold">{remoteUser?.fullName || 'Remote User'}</p>
                      <div className="flex items-center gap-2">
                        {remoteMuted ? (
                          <MicOff className="w-3 h-3 text-red-400" />
                        ) : (
                          <Mic className="w-3 h-3 text-green-400" />
                        )}
                        <span className="text-xs text-gray-300">
                          {remoteMuted ? 'Muted' : 'Speaking'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {remoteHandRaised && (
                    <div className="backdrop-blur-xl bg-yellow-500/90 px-4 py-3 rounded-xl flex items-center gap-2 animate-bounce">
                      <Hand className="w-5 h-5 text-white" />
                      <span className="text-white font-semibold">Hand Raised</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Local Video (Picture-in-Picture) */}
          <div className={`relative group ${
            viewMode === 'speaker' 
              ? 'order-2 w-64 aspect-video' 
              : 'aspect-video'
          }`}>
            <div className={`relative w-full h-full rounded-3xl overflow-hidden shadow-2xl border-4 transition-all ${
              localStream
                ? isDarkMode
                  ? 'border-purple-600 ring-4 ring-purple-600/30'
                  : 'border-blue-500 ring-4 ring-blue-500/30'
                : isDarkMode
                ? 'border-gray-800'
                : 'border-gray-200'
            }`}>
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  !localStream || !isVideoEnabled ? 'hidden' : ''
                } ${isScreenSharing ? 'scale-75' : ''}`}
              />

              {/* Local Video Placeholder / Camera Off */}
              {(!localStream || !isVideoEnabled) && (
                <div className={`absolute inset-0 flex flex-col items-center justify-center ${
                  isDarkMode 
                    ? 'bg-gradient-to-br from-gray-800 to-gray-900' 
                    : 'bg-gradient-to-br from-blue-100 to-purple-100'
                }`}>
                  <div className={`w-24 h-24 rounded-full flex items-center justify-center ${
                    isDarkMode ? 'bg-gray-700' : 'bg-white'
                  } shadow-xl`}>
                    {!isVideoEnabled ? (
                      <VideoOff className={`w-12 h-12 ${
                        isDarkMode ? 'text-gray-500' : 'text-gray-400'
                      }`} />
                    ) : (
                      <User className={`w-12 h-12 ${
                        isDarkMode ? 'text-gray-500' : 'text-gray-400'
                      }`} />
                    )}
                  </div>
                  <p className={`mt-4 text-lg font-semibold ${
                    isDarkMode ? 'text-gray-300' : 'text-gray-700'
                  }`}>
                    {!isVideoEnabled ? 'Camera Off' : 'You'}
                  </p>
                </div>
              )}

              {/* Local User Info */}
              {localStream && (
                <div className="absolute bottom-3 left-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="backdrop-blur-xl bg-black/50 px-3 py-2 rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                        <span className="text-white font-bold text-sm">Y</span>
                      </div>
                      <span className="text-white font-medium text-sm">You</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {!isAudioEnabled && (
                        <MicOff className="w-4 h-4 text-red-400" />
                      )}
                      {!isVideoEnabled && (
                        <VideoOff className="w-4 h-4 text-red-400" />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Screen Sharing Indicator */}
              {isScreenSharing && (
                <div className="absolute top-3 right-3">
                  <div className="backdrop-blur-xl bg-green-500/90 px-3 py-1 rounded-lg flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-white" />
                    <span className="text-white font-semibold text-xs">Sharing</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Call ID Display */}
        {callId && (callStatus === 'connecting' || callStatus === 'connected') && (
          <div className="mt-6 flex justify-center">
            <div className={`backdrop-blur-xl border-2 rounded-2xl px-6 py-4 shadow-2xl ${
              isDarkMode 
                ? 'bg-gray-800/80 border-gray-700' 
                : 'bg-white/80 border-gray-200'
            }`}>
              <div className="flex items-center gap-4">
                <div>
                  <p className={`text-xs font-medium mb-1 ${
                    isDarkMode ? 'text-gray-400' : 'text-gray-500'
                  }`}>
                    Meeting ID
                  </p>
                  <p className={`font-mono text-lg font-bold ${
                    isDarkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    {callId}
                  </p>
                </div>
                <button
                  onClick={copyCallId}
                  className={`p-3 rounded-xl transition-all transform hover:scale-105 ${
                    copied
                      ? 'bg-green-500 text-white'
                      : isDarkMode
                      ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                  title="Copy Meeting ID"
                >
                  {copied ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <Copy className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Control Bar */}
      <div
        className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50"
        onMouseEnter={() => setIsHoveringControls(true)}
        onMouseLeave={() => setIsHoveringControls(false)}
      >
        <div className={`backdrop-blur-2xl border-2 rounded-3xl shadow-2xl transition-all transform ${
          isDarkMode 
            ? 'bg-gray-900/95 border-gray-800' 
            : 'bg-white/95 border-gray-200'
        } ${isHoveringControls ? 'scale-105' : 'scale-100'}`}>
          <div className="px-6 py-4">
            {/* Pre-Call Controls */}
            {callStatus === 'idle' && (
              <div className="flex items-center gap-4">
                <button
                  onClick={startWebcam}
                  className="group relative px-8 py-4 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white rounded-2xl font-bold text-lg shadow-xl hover:shadow-2xl transition-all transform hover:scale-105 flex items-center gap-3"
                >
                  <Video className="w-6 h-6" />
                  <span>Join or Start Meeting</span>
                  <div className="absolute inset-0 bg-white/20 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                </button>
              </div>
            )}

            {/* Ready to Call Controls */}
            {callStatus === 'ready' && !showJoinModal && (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowJoinModal(true)}
                  className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 flex items-center gap-2"
                >
                  <Phone className="w-5 h-5" />
                  <span>Start New Call</span>
                </button>
                
                <div className={`h-12 w-px ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>
                
                <button
                  onClick={() => setShowJoinModal(true)}
                  className={`px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 flex items-center gap-2 ${
                    isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                >
                  <Users className="w-5 h-5" />
                  <span>Join with ID</span>
                </button>
              </div>
            )}

            {/* Active Call Controls */}
            {(callStatus === 'connecting' || callStatus === 'connected') && (
              <div className="flex items-center gap-3">
                {/* Microphone */}
                <button
                  onClick={toggleAudio}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    isAudioEnabled
                      ? isDarkMode
                        ? 'bg-gray-800 text-white hover:bg-gray-700'
                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                  title={isAudioEnabled ? 'Mute' : 'Unmute'}
                >
                  {isAudioEnabled ? (
                    <Mic className="w-6 h-6" />
                  ) : (
                    <MicOff className="w-6 h-6" />
                  )}
                </button>

                {/* Camera */}
                <button
                  onClick={toggleVideo}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    isVideoEnabled
                      ? isDarkMode
                        ? 'bg-gray-800 text-white hover:bg-gray-700'
                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                  title={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
                >
                  {isVideoEnabled ? (
                    <Video className="w-6 h-6" />
                  ) : (
                    <VideoOff className="w-6 h-6" />
                  )}
                </button>

                {/* Screen Share */}
                <button
                  onClick={toggleScreenShare}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    isScreenSharing
                      ? 'bg-blue-500 text-white hover:bg-blue-600'
                      : isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
                >
                  {isScreenSharing ? (
                    <MonitorOff className="w-6 h-6" />
                  ) : (
                    <Monitor className="w-6 h-6" />
                  )}
                </button>

                <div className={`h-12 w-px ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>

                {/* Hand Raise */}
                <button
                  onClick={toggleHandRaise}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    handRaised
                      ? 'bg-yellow-500 text-white hover:bg-yellow-600 animate-bounce'
                      : isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title="Raise hand"
                >
                  <Hand className="w-6 h-6" />
                </button>

                {/* Chat */}
                <button
                  onClick={() => setShowChat(!showChat)}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 relative ${
                    showChat
                      ? 'bg-blue-500 text-white'
                      : isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title="Chat"
                >
                  <MessageSquare className="w-6 h-6" />
                  {chatMessages.length > 0 && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                      {chatMessages.length}
                    </div>
                  )}
                </button>

                {/* Participants */}
                <button
                  onClick={() => setShowParticipants(!showParticipants)}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    showParticipants
                      ? 'bg-blue-500 text-white'
                      : isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title="Participants"
                >
                  <Users className="w-6 h-6" />
                </button>

                {/* View Mode */}
                <button
                  onClick={() => setViewMode(viewMode === 'grid' ? 'speaker' : 'grid')}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title="Change layout"
                >
                  <Grid3x3 className="w-6 h-6" />
                </button>

                {/* Fullscreen */}
                <button
                  onClick={toggleFullscreen}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-6 h-6" />
                  ) : (
                    <Maximize2 className="w-6 h-6" />
                  )}
                </button>

                {/* More Options */}
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`p-4 rounded-2xl transition-all transform hover:scale-110 ${
                    showSettings
                      ? 'bg-blue-500 text-white'
                      : isDarkMode
                      ? 'bg-gray-800 text-white hover:bg-gray-700'
                      : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                  }`}
                  title="More options"
                >
                  <MoreVertical className="w-6 h-6" />
                </button>

                <div className={`h-12 w-px ${isDarkMode ? 'bg-gray-700' : 'bg-gray-300'}`}></div>

                {/* End Call */}
                <button
                  onClick={endCall}
                  className="p-4 bg-red-500 text-white rounded-2xl hover:bg-red-600 transition-all transform hover:scale-110 shadow-xl hover:shadow-2xl"
                  title="Leave call"
                >
                  <PhoneOff className="w-6 h-6" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Join Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-3xl shadow-2xl p-8 ${
            isDarkMode ? 'bg-gray-900 border-2 border-gray-800' : 'bg-white'
          }`}>
            <div className="text-center mb-6">
              <div className="inline-block p-4 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 rounded-2xl mb-4">
                <Video className="w-8 h-8 text-white" />
              </div>
              <h2 className={`text-2xl font-bold mb-2 ${
                isDarkMode ? 'text-white' : 'text-gray-900'
              }`}>
                Join Meeting
              </h2>
              <p className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                Start a new call or join an existing one
              </p>
            </div>

            <div className="space-y-4">
              <input
                type="text"
                placeholder="Your name (optional)"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                  isDarkMode
                    ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500'
                    : 'bg-gray-50 border-gray-200 text-gray-900'
                }`}
              />

              <div className="relative">
                <input
                  type="text"
                  placeholder="Meeting ID (to join existing call)"
                  value={callId}
                  onChange={(e) => setCallId(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                    isDarkMode
                      ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500'
                      : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={createCall}
                  className="flex-1 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                >
                  Start New Call
                </button>
                <button
                  onClick={answerCall}
                  disabled={!callId}
                  className="flex-1 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Join Call
                </button>
              </div>

              <button
                onClick={() => setShowJoinModal(false)}
                className={`w-full py-3 rounded-xl font-medium transition-all ${
                  isDarkMode
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Panel */}
      {showChat && (
        <div className={`fixed right-6 bottom-28 w-96 h-[500px] rounded-3xl shadow-2xl border-2 overflow-hidden animate-slideInRight ${
          isDarkMode 
            ? 'bg-gray-900/95 border-gray-800' 
            : 'bg-white/95 border-gray-200'
        } backdrop-blur-xl`}>
          <div className={`p-4 border-b-2 ${
            isDarkMode ? 'border-gray-800' : 'border-gray-200'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-lg ${
                isDarkMode ? 'text-white' : 'text-gray-900'
              }`}>
                Chat
              </h3>
              <button
                onClick={() => setShowChat(false)}
                className={`p-2 rounded-lg transition-all ${
                  isDarkMode
                    ? 'hover:bg-gray-800 text-gray-400'
                    : 'hover:bg-gray-100 text-gray-600'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col h-[calc(100%-130px)] p-4 overflow-y-auto space-y-3">
            {chatMessages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center">
                <MessageSquare className={`w-16 h-16 mb-3 ${
                  isDarkMode ? 'text-gray-700' : 'text-gray-300'
                }`} />
                <p className={`text-center ${
                  isDarkMode ? 'text-gray-500' : 'text-gray-500'
                }`}>
                  No messages yet.<br />Start the conversation!
                </p>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div key={msg.id} className="animate-slideIn">
                  <div className={`p-3 rounded-2xl ${
                    msg.self
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white ml-auto max-w-[80%]'
                      : isDarkMode
                      ? 'bg-gray-800 text-white max-w-[80%]'
                      : 'bg-gray-100 text-gray-900 max-w-[80%]'
                  }`}>
                    <p className="text-sm font-medium mb-1">{msg.sender}</p>
                    <p className="text-sm">{msg.text}</p>
                    <p className={`text-xs mt-1 ${
                      msg.self
                        ? 'text-blue-100'
                        : isDarkMode
                        ? 'text-gray-500'
                        : 'text-gray-500'
                    }`}>
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className={`p-4 border-t-2 ${
            isDarkMode ? 'border-gray-800' : 'border-gray-200'
          }`}>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Type a message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                className={`flex-1 px-4 py-2 rounded-xl border-2 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                  isDarkMode
                    ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500'
                    : 'bg-gray-50 border-gray-200 text-gray-900'
                }`}
              />
              <button
                onClick={sendMessage}
                disabled={!newMessage.trim()}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Participants Panel */}
      {showParticipants && (
        <div className={`fixed right-6 bottom-28 w-80 rounded-3xl shadow-2xl border-2 overflow-hidden animate-slideInRight ${
          isDarkMode 
            ? 'bg-gray-900/95 border-gray-800' 
            : 'bg-white/95 border-gray-200'
        } backdrop-blur-xl`}>
          <div className={`p-4 border-b-2 ${
            isDarkMode ? 'border-gray-800' : 'border-gray-200'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-lg ${
                isDarkMode ? 'text-white' : 'text-gray-900'
              }`}>
                Participants ({callStatus === 'connected' ? 2 : 1})
              </h3>
              <button
                onClick={() => setShowParticipants(false)}
                className={`p-2 rounded-lg transition-all ${
                  isDarkMode
                    ? 'hover:bg-gray-800 text-gray-400'
                    : 'hover:bg-gray-100 text-gray-600'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3 max-h-96 overflow-y-auto">
            {/* You */}
            <div className={`p-4 rounded-2xl transition-all ${
              isDarkMode ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-50 hover:bg-gray-100'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold">Y</span>
                </div>
                <div className="flex-1">
                  <p className={`font-semibold ${
                    isDarkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    {userName || authUser?.fullName || 'You'} (Host)
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {isAudioEnabled ? (
                      <Mic className="w-3 h-3 text-green-500" />
                    ) : (
                      <MicOff className="w-3 h-3 text-red-500" />
                    )}
                    {isVideoEnabled ? (
                      <Video className="w-3 h-3 text-green-500" />
                    ) : (
                      <VideoOff className="w-3 h-3 text-red-500" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Remote User */}
            {callStatus === 'connected' && (
              <div className={`p-4 rounded-2xl transition-all ${
                isDarkMode ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-50 hover:bg-gray-100'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold">{(remoteUser?.fullName || 'R').charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1">
                    <p className={`font-semibold ${
                      isDarkMode ? 'text-white' : 'text-gray-900'
                    }`}>
                      {remoteUser?.fullName || 'Remote User'}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      {!remoteMuted ? (
                        <Mic className="w-3 h-3 text-green-500" />
                      ) : (
                        <MicOff className="w-3 h-3 text-red-500" />
                      )}
                      {remoteVideoEnabled ? (
                        <Video className="w-3 h-3 text-green-500" />
                      ) : (
                        <VideoOff className="w-3 h-3 text-red-500" />
                      )}
                    </div>
                  </div>
                  {remoteHandRaised && (
                    <Hand className="w-5 h-5 text-yellow-500 animate-bounce" />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CSS Animations */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translate(-50%, -20px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }

        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(100%);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }

        .animate-slideDown {
          animation: slideDown 0.3s ease-out;
        }

        .animate-slideInRight {
          animation: slideInRight 0.3s ease-out;
        }

        .animate-slideIn {
          animation: slideIn 0.3s ease-out;
        }

        video {
          transform: scaleX(-1);
        }
      `}</style>
    </div>
  );
};

export default VideoCall;
