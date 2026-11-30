import { useState, useEffect, useRef, useCallback } from "react";
import PropTypes from "prop-types";
import { Check, Copy, Grid3x3, Hand, Maximize2, MessageSquare, Mic, MicOff, Minimize2, Monitor, MonitorOff, PhoneOff, ShieldCheck, User, Users, Video, VideoOff, X } from "lucide-react";
import { Button, Feedback, IconButton, LoadingLabel, TextField } from "../public-site/Primitives.jsx";
import { Badge, Dialog, LoadingState, Page, PageHeading } from "../workspace/WorkspaceUi.jsx";
import "./VideoCall.css";
import { socket } from '../lib/socket';
import { getIceServers } from '../lib/config.js';
import { useAuthStore } from '../store/useAuthStore';
import Avatar from "../components/Avatar.jsx";

const servers = { iceServers: getIceServers() };

const VideoCall = () => {
  const authUser = useAuthStore((state) => state.authUser);

  // State management
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callId, setCallId] = useState('');
  const [callStatus, setCallStatus] = useState('idle');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid or speaker
  const [connectionQuality, setConnectionQuality] = useState(null);
  const [callDuration, setCallDuration] = useState(0);
  const [handRaised, setHandRaised] = useState(false);
  const [remoteHandRaised, setRemoteHandRaised] = useState(false);
  const [remoteMuted, setRemoteMuted] = useState(false);
  const [remoteVideoEnabled, setRemoteVideoEnabled] = useState(true);
  const [requestingMedia, setRequestingMedia] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [userName, setUserName] = useState(authUser?.fullName || '');
  const [remoteUser, setRemoteUser] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');

  const previewRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const containerRef = useRef(null);
  const callTimerRef = useRef(null);
  const meetingHeading = useRef(null);
  const deviceButton = useRef(null);

  // Refs that the signalling handlers read so they never see stale closures.
  const pcRef = useRef(null);
  const displayRef = useRef(null);
  const pendingMedia = useRef({ id: 0 }).current;
  const actionPending = useRef(false);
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
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
    if (previewRef.current) previewRef.current.srcObject = localStream;
  }, [localStream, showJoinModal]);

  useEffect(() => {
    if (remoteVideoRef.current) {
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
    // The transport can be open while the server is still checking the session.
    if (!socket.active) socket.connect();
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
        const currentStream = localStreamRef.current;
        if (socket.connected && roomIdRef.current && currentStream) {
          socket.emit('media-state', {
            isAudioEnabled: currentStream.getAudioTracks().some((track) => track.enabled),
            isVideoEnabled: currentStream.getVideoTracks().some((track) => track.enabled),
          });
        }
      } else if (state === 'failed') {
        setCallStatus('interrupted');
        setError('The call connection failed. End this call and try again.');
      } else if (state === 'disconnected') {
        setCallStatus('interrupted');
        setError('The call connection was interrupted. End and rejoin if it does not recover.');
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
  const endCall = useCallback((message = '') => {
    pendingMedia.id++;
    actionPending.current = false;
    displayRef.current?.getTracks().forEach((track) => track.stop());
    displayRef.current = null;
    setShowJoinModal(false);
    if (roomIdRef.current && socket.connected) {
      socket.emit('leave-room', { roomId: roomIdRef.current });
    }
    roomIdRef.current = '';
    socket.disconnect();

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
    setNewMessage('');
    setRemoteUser(null);
    setRemoteMuted(false);
    setRemoteVideoEnabled(true);
    setRemoteHandRaised(false);
    setHandRaised(false);
    setIsAudioEnabled(true);
    setIsVideoEnabled(true);
    setError('');
    setNotice(message);
    setConnectionQuality(null);
    requestAnimationFrame(() => deviceButton.current?.focus());
  }, [pendingMedia]);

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

    const onPeerLeft = () => endCall('The other participant left. Start or join a new meeting to continue.');
    const onDisconnect = () => {
      if (roomIdRef.current) endCall('The call connection closed. Start or join a meeting to reconnect.');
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

    const onPeerProfile = (profile) => setRemoteUser((previous) => previous?.id === profile?.id ? profile : previous);
    s.on('peer-joined', onPeerJoined);
    s.on('peer-profile', onPeerProfile);
    s.on('signal', onSignal);
    s.on('peer-left', onPeerLeft);
    s.on('disconnect', onDisconnect);
    s.on('media-state', onMediaState);
    s.on('hand-raise', onHandRaise);
    s.on('chat-message', onChatMessage);
    s.on('connect_error', onConnectError);

    return () => {
      s.off('peer-joined', onPeerJoined);
      s.off('peer-profile', onPeerProfile);
      s.off('signal', onSignal);
      s.off('peer-left', onPeerLeft);
      s.off('disconnect', onDisconnect);
      s.off('media-state', onMediaState);
      s.off('hand-raise', onHandRaise);
      s.off('chat-message', onChatMessage);
      s.off('connect_error', onConnectError);
    };
  }, [endCall]);

  // Release everything when the participant leaves the page.
  useEffect(() => {
    return () => {
      if (roomIdRef.current && socket.connected) {
        socket.emit('leave-room', { roomId: roomIdRef.current });
      }
      socket.disconnect();
      pendingMedia.id++;
      displayRef.current?.getTracks().forEach((track) => track.stop());
      displayRef.current = null;
      if (pcRef.current) {
        try { pcRef.current.close(); } catch { /* already closed */ }
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
  }, [pendingMedia]);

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
    const request = ++pendingMedia.id;
    try {
      setError('');
      setNotice('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (request !== pendingMedia.id) { stream.getTracks().forEach((track) => track.stop()); return; }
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
      if (request === pendingMedia.id) handleMediaError(err);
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
    if (actionPending.current) return;
    if (!localStreamRef.current) {
      setError('Please allow camera and microphone access first.');
      return;
    }
    try {
      setError('');
      actionPending.current = true;
      const request = pendingMedia.id;
      setCallStatus('connecting');
      const s = ensureSocket();
      const res = await emitWithAck(s, 'create-room', {});
      if (request !== pendingMedia.id) return;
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
    } finally { actionPending.current = false; }
  };

  const answerCall = async () => {
    if (actionPending.current) return;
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
      actionPending.current = true;
      const request = pendingMedia.id;
      setCallStatus('connecting');
      const s = ensureSocket();
      roomIdRef.current = id;
      isOffererRef.current = false;
      pendingCandidatesRef.current = [];
      createPeerConnection();
      const res = await emitWithAck(s, 'join-room', { roomId: id });
      if (request !== pendingMedia.id) return;
      if (!res?.ok) {
        roomIdRef.current = '';
        pcRef.current?.close();
        pcRef.current = null;
        if (res?.error === 'ROOM_FULL') setError('This call already has two participants.');
        else if (res?.error === 'INVALID_ROOM') setError('That Meeting ID is not valid.');
        else setError('Call not found. Please check the Meeting ID.');
        setCallStatus('ready');
        return;
      }
      if (Array.isArray(res.peers) && res.peers[0]) setRemoteUser(res.peers[0]);
      createPeerConnection();
      setShowJoinModal(false);
      // Await the host's offer (see the signal handler).
    } catch (err) {
      console.error('Error answering call:', err);
      roomIdRef.current = '';
      pcRef.current?.close();
      pcRef.current = null;
      setError('Failed to join call. Please try again.');
      setCallStatus('ready');
    } finally { actionPending.current = false; }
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
    const display = displayRef.current;
    displayRef.current = null;
    display?.getTracks().forEach((track) => track.stop());
    const peer = pcRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream) {
      setIsScreenSharing(false);
      return;
    }
    const videoTrack = stream.getVideoTracks()[0];
    const sender = peer.getSenders().find(s => s.track?.kind === 'video');
    try { if (sender && videoTrack) await sender.replaceTrack(videoTrack); }
    catch { setError('Could not restore the camera after screen sharing.'); }
    setIsScreenSharing(false);
  }, []);

  const toggleScreenShare = async () => {
    const peer = pcRef.current;
    if (!peer) return;
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        if (pcRef.current !== peer) { screenStream.getTracks().forEach((track) => track.stop()); return; }
        displayRef.current = screenStream;
        const screenTrack = screenStream.getVideoTracks()[0];

        const sender = peer.getSenders().find(s => s.track?.kind === 'video');
        if (!sender || !screenTrack) { await stopScreenShare(); return; }
        await sender.replaceTrack(screenTrack);

        screenTrack.onended = () => {
          stopScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        await stopScreenShare();
        if (err?.name !== 'AbortError') {
          setError('Screen sharing was cancelled or is not available on this device.');
        }
      }
    } else {
      await stopScreenShare();
    }
  };

  const copyCallId = async () => {
    try {
      await navigator.clipboard.writeText(callId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy the meeting ID. Select and copy it manually.');
    }
  };

  useEffect(() => {
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await containerRef.current?.requestFullscreen();
    } catch { setError('Fullscreen is unavailable.'); }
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
    if (!text || !socket.connected || !roomIdRef.current) return;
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

  const active = ["connecting", "connected", "interrupted"].includes(callStatus) && !showJoinModal;
  useEffect(() => {
    if (active) meetingHeading.current?.focus({ preventScroll: true });
  }, [active]);
  const connected = callStatus === "connected";
  const starting = showJoinModal && callStatus === "connecting";
  const name = userName.trim() || authUser?.fullName || "You";
  const peerName = remoteUser?.fullName || "Peer";
  const status = connected ? "Connected" : callStatus === "interrupted" ? "Connection interrupted" : active ? "Waiting for your peer" : "Before the call";
  const mic = { icon: isAudioEnabled ? Mic : MicOff, label: isAudioEnabled ? "Mute" : "Unmute", pressed: !isAudioEnabled, onClick: toggleAudio };
  const camera = { icon: isVideoEnabled ? Video : VideoOff, label: isVideoEnabled ? "Turn off camera" : "Turn on camera", pressed: !isVideoEnabled, onClick: toggleVideo };

  return <Page className="pp-meeting-page">
    <PageHeading className="pp-feature-heading pp-tone-blue" icon={Video} label="Practice together" title="Video calls">
      {active ? "Practice with your peer in a one-to-one meeting." : "Check your camera and microphone, then create or join a peer practice call."}
    </PageHeading>
    <div className="pp-meeting" data-meeting-state={active ? "active" : "preflight"} ref={containerRef}>
      <div className="pp-meeting-header">
        <div className="pp-row"><span className="pp-feature-icon"><Video size={18} aria-hidden="true" /></span><div>
          <h2 ref={meetingHeading} tabIndex={-1}>Peer practice room</h2><span className="pp-muted">{connected ? formatDuration(callDuration) : "One-to-one video"}</span>
        </div></div>
        <div className="pp-row" aria-live="polite"><Badge tone={connected ? "success" : callStatus === "interrupted" ? "warning" : "neutral"}>{status}</Badge>
          {connected && connectionQuality && <Badge>Connection: {connectionQuality}</Badge>}</div>
      </div>
      {!showJoinModal && notice && <Feedback tone="notice">{notice}</Feedback>}
      {!showJoinModal && error && <div className="pp-row"><Feedback>{error}</Feedback><Button variant="quiet" onClick={() => setError("")}>Dismiss error</Button></div>}
      {active && callId && <div className="pp-meeting-code"><div><span>Meeting ID</span><code>{callId}</code></div>
        <Button variant="secondary" onClick={copyCallId}>{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}{copied ? "Copied" : "Copy meeting ID"}</Button>
      </div>}
      <div className={`pp-meeting-content${active && (showChat || showParticipants) ? " pp-meeting-content--with-panel" : ""}`}>
        <div className="pp-stack">
          <div className={`pp-meeting-tiles${active ? " pp-meeting-tiles--active" : ""}${viewMode === "speaker" ? " pp-meeting-tiles--speaker" : ""}`}>
            <figure className="pp-video-tile pp-video-local">
              <video ref={localVideoRef} autoPlay muted playsInline aria-label="Your camera" hidden={!localStream || !isVideoEnabled} />
              {(!localStream || !isVideoEnabled) && <div className="pp-video-fallback"><Avatar person={authUser || undefined} />
                <span>{localStream ? "Camera off" : "Camera preview"}</span></div>}
              <figcaption><strong>{active ? `${name} (you)` : "You"}</strong>{!isAudioEnabled && <MicOff size={16} aria-label="Microphone muted" />}
                {handRaised && <Hand size={16} aria-label="Hand raised" />}{isScreenSharing && <Monitor size={16} aria-label="Screen sharing" />}</figcaption>
            </figure>
            <figure className="pp-video-tile pp-video-peer" hidden={!active}>
              <video ref={remoteVideoRef} autoPlay playsInline aria-label="Peer video" className={!connected || !remoteVideoEnabled ? "pp-video-audio-only" : undefined} />
              {(!connected || !remoteVideoEnabled) && <div className="pp-video-fallback">{remoteUser ? <Avatar person={remoteUser} /> : <Users size={26} aria-hidden="true" />}
                <span>{connected ? "Peer camera off" : callStatus === "interrupted" ? "Connection interrupted" : "Waiting for your peer"}</span></div>}
              <figcaption><strong>{peerName}</strong>{remoteMuted && <MicOff size={16} aria-label="Peer microphone muted" />}
                {remoteHandRaised && <Hand size={16} aria-label="Peer hand raised" />}</figcaption>
            </figure>
          </div>
          {active && <div className="pp-meeting-controls" role="group" aria-label="Meeting controls">
            <MeetingControl {...mic} /><MeetingControl {...camera} />
            <MeetingControl icon={isScreenSharing ? MonitorOff : Monitor} label={isScreenSharing ? "Stop sharing" : "Share screen"} pressed={isScreenSharing}
              disabled={!connected || !navigator.mediaDevices?.getDisplayMedia} onClick={toggleScreenShare} />
            <MeetingControl icon={MessageSquare} label="Chat" pressed={showChat} onClick={() => setShowChat(!showChat)} />
            <MeetingControl icon={Users} label="Participants" pressed={showParticipants} onClick={() => setShowParticipants(!showParticipants)} />
            <MeetingControl icon={Hand} label={handRaised ? "Lower hand" : "Raise hand"} pressed={handRaised} onClick={toggleHandRaise} />
            <MeetingControl icon={viewMode === "grid" ? Grid3x3 : User} label={viewMode === "grid" ? "Speaker view" : "Grid view"} onClick={() => setViewMode(viewMode === "grid" ? "speaker" : "grid")} />
            {document.fullscreenEnabled && <MeetingControl icon={isFullscreen ? Minimize2 : Maximize2} label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFullscreen} />}
            <MeetingControl icon={PhoneOff} label="Leave call" danger onClick={() => endCall("You left the meeting.")} />
          </div>}
        </div>
        {active && (showChat || showParticipants) && <aside className="pp-meeting-panel">
          <div className="pp-panel-heading"><h2>{showChat ? "Meeting chat" : "Participants"}</h2>
            <IconButton aria-label={showChat ? "Close chat" : "Close participants"}
              onClick={() => { setShowChat(false); setShowParticipants(false); }}><X size={18} aria-hidden="true" /></IconButton></div>
          {showChat ? <>
            <div className="pp-meeting-messages" role="log" aria-label="Meeting messages" tabIndex={0}>
              {chatMessages.length ? <ul>{chatMessages.map((message) => <li key={message.id}>
                <div><strong>{message.self ? "You" : message.sender}</strong><small>{message.timestamp}</small></div><p>{message.text}</p>
              </li>)}</ul> : <p className="pp-muted">No messages yet.</p>}
            </div>
            <form className="pp-stack" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
              <TextField id="meeting-message" label="Message" value={newMessage} onChange={(event) => setNewMessage(event.target.value)} maxLength={2000} />
              <Button type="submit" variant="secondary" disabled={!newMessage.trim() || !connected}>Send message</Button>
            </form>
          </> : null}
          {showParticipants && <ul className="pp-work-list" aria-label="Participants">
            <li><div className="pp-row"><Avatar person={authUser || undefined} /><div><strong>{name} (you)</strong><p className="pp-muted">{isAudioEnabled ? "Mic on" : "Muted"} · {isVideoEnabled ? "Camera on" : "Camera off"}{handRaised ? " · Hand raised" : ""}</p></div></div></li>
            {remoteUser && <li><div className="pp-row"><Avatar person={remoteUser} /><div><strong>{peerName}</strong><p className="pp-muted">{remoteMuted ? "Muted" : "Mic on"} · {remoteVideoEnabled ? "Camera on" : "Camera off"}{remoteHandRaised ? " · Hand raised" : ""}</p></div></div></li>}
          </ul>}
        </aside>}
      </div>
      {!active && <div className="pp-meeting-intro">
        <div><span className="pp-feature-icon"><ShieldCheck size={19} aria-hidden="true" /></span><h3>Check your devices</h3><p className="pp-muted">Allow camera and microphone access to preview and turn either device off before joining.</p></div>
        <button ref={deviceButton} type="button" className="pp-button pp-button--primary" onClick={async () => {
          setRequestingMedia(true);
          try { await startWebcam(); } finally { setRequestingMedia(false); }
        }} disabled={requestingMedia || showJoinModal}>
          {requestingMedia ? <LoadingLabel>Requesting devices…</LoadingLabel> : <><Video size={17} aria-hidden="true" /> Join or Start Meeting</>}
        </button>
      </div>}
    </div>
    <Dialog open={showJoinModal} title="Join or start a call" icon={Video} className="pp-meeting-preflight" onDismiss={() => endCall()} busy={starting}>
      <form className="pp-stack" onSubmit={(event) => { event.preventDefault(); answerCall(); }}>
        <div className="pp-video-tile pp-video-preview">
          <video ref={previewRef} autoPlay muted playsInline aria-label="Device preview" hidden={!isVideoEnabled} />
          {!isVideoEnabled && <div className="pp-video-fallback"><VideoOff size={24} aria-hidden="true" />Camera off</div>}
        </div>
        <div className="pp-row" role="group" aria-label="Device controls">
          <MeetingControl {...mic} disabled={starting} /><MeetingControl {...camera} disabled={starting} />
        </div>
        <TextField id="meeting-display-name" label="Local display name" value={userName} maxLength={80}
          onChange={(event) => setUserName(event.target.value)} disabled={starting} />
        <TextField id="meeting-id" label="Meeting ID" hint="Enter a meeting ID to join a call someone else started." value={callId}
          onChange={(event) => setCallId(event.target.value)} disabled={starting} spellCheck={false} autoComplete="off" />
        <Feedback>{error}</Feedback>
        {starting && <LoadingState>Connecting to the meeting…</LoadingState>}
        <div className="pp-dialog-actions">
          <Button variant="secondary" onClick={() => endCall()} disabled={starting}>Cancel</Button>
          <Button variant="secondary" type="submit" disabled={starting || !callId.trim()}>Join call</Button>
          <Button onClick={createCall} disabled={starting}>Start New Call</Button>
        </div>
      </form>
    </Dialog>
  </Page>;
};

function MeetingControl({ icon: Icon, label, pressed, danger, disabled, onClick }) {
  return <button type="button" className={`pp-meeting-control${danger ? " pp-meeting-control--danger" : ""}`}
    title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
    <Icon size={18} aria-hidden="true" /><span>{label}</span>
  </button>;
}
MeetingControl.propTypes = {
  icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, pressed: PropTypes.bool,
  danger: PropTypes.bool, disabled: PropTypes.bool, onClick: PropTypes.func.isRequired,
};

export default VideoCall;
