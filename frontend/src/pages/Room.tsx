import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCall, type CallState } from '../lib/useCall'

function Video({ stream, muted, mirror, className }: { stream: MediaStream | null; muted?: boolean; mirror?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => { if (ref.current) ref.current.srcObject = stream }, [stream])
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} style={mirror ? { transform: 'scaleX(-1)' } : undefined} />
}

// Try camera+mic, then camera only, then mic only, so one missing device doesn't block the call.
async function getMedia(): Promise<MediaStream> {
  const tries = [{ video: true, audio: true }, { video: true, audio: false }, { video: false, audio: true }]
  let last: unknown
  for (const c of tries) {
    try { return await navigator.mediaDevices.getUserMedia(c) } catch (e) {
      last = e
      if ((e as DOMException).name === 'NotAllowedError') break // permission denied: retrying won’t help
    }
  }
  throw last
}

function explain(e: unknown) {
  const name = (e as DOMException)?.name
  if (name === 'NotAllowedError') return 'Access was denied. Click the camera icon in the address bar, allow camera and microphone, then reload.'
  if (name === 'NotFoundError') return 'No camera or microphone was found. Plug one in, then reload.'
  if (name === 'NotReadableError') return 'Your camera is in use by another app or tab. Close it, then reload.'
  return `Couldn’t start the camera (${name ?? 'unknown error'}).`
}

const message: Record<CallState, string> = {
  connecting: 'Connecting…',
  waiting: 'Waiting for someone to join. Copy the link and send it.',
  connected: '',
  full: 'This room already has two people. Start a new call instead.',
  error: 'Can’t reach the other person. Check that the backend is running, then reload.',
}

export function Room() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [sharing, setSharing] = useState(false)
  const [copied, setCopied] = useState(false)
  const screen = useRef<MediaStream | null>(null)
  const { remote, state, replaceVideo } = useCall(id, stream, joined)

  useEffect(() => {
    if (!navigator.mediaDevices) { setError('Camera access needs https or localhost.'); return }
    let s: MediaStream | null = null
    let dead = false
    getMedia()
      .then((m) => { if (dead) m.getTracks().forEach((t) => t.stop()); else { s = m; setStream(m) } })
      .catch((e) => setError(explain(e)))
    return () => { dead = true; s?.getTracks().forEach((t) => t.stop()); screen.current?.getTracks().forEach((t) => t.stop()) }
  }, [])

  const toggle = (kind: 'audio' | 'video') => {
    const on = kind === 'audio' ? !mic : !cam
    ;(kind === 'audio' ? stream?.getAudioTracks() : stream?.getVideoTracks())?.forEach((t) => (t.enabled = on))
    kind === 'audio' ? setMic(on) : setCam(on)
  }

  const stopShare = () => {
    screen.current?.getTracks().forEach((t) => t.stop())
    screen.current = null
    const camTrack = stream?.getVideoTracks()[0]
    if (camTrack) replaceVideo(camTrack)
    setSharing(false)
  }

  const share = async () => {
    if (sharing) return stopShare()
    try {
      const d = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const t = d.getVideoTracks()[0]
      screen.current = d
      await replaceVideo(t)
      t.onended = stopShare
      setSharing(true)
    } catch { /* cancelled */ }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (error) return <div className="room center"><p className="note">{error}</p><button className="btn" onClick={() => nav('/')}>Back home</button></div>

  if (!joined) {
    return (
      <div className="room center">
        <div className="lobby">
          <Video stream={stream} muted mirror className="preview" />
          <h2>Ready to join?</h2>
          <p className="note">Room {id}</p>
          <div className="row">
            <button className={`btn ${mic ? '' : 'off'}`} onClick={() => toggle('audio')}>{mic ? 'Mute' : 'Unmute'}</button>
            <button className={`btn ${cam ? '' : 'off'}`} onClick={() => toggle('video')}>{cam ? 'Camera off' : 'Camera on'}</button>
          </div>
          <button className="btn primary" disabled={!stream} onClick={() => setJoined(true)}>Join call</button>
        </div>
      </div>
    )
  }

  return (
    <div className="room">
      <div className="stage">
        {remote ? <Video stream={remote} className="remote" /> : <div className="waiting"><p>{message[state]}</p></div>}
        <Video stream={stream} muted mirror={!sharing} className="pip" />
      </div>
      <div className="controls">
        <button className={`btn ${mic ? '' : 'off'}`} onClick={() => toggle('audio')}>{mic ? 'Mute' : 'Unmute'}</button>
        <button className={`btn ${cam ? '' : 'off'}`} onClick={() => toggle('video')}>{cam ? 'Camera off' : 'Camera on'}</button>
        <button className={`btn ${sharing ? 'off' : ''}`} onClick={share}>{sharing ? 'Stop sharing' : 'Share screen'}</button>
        <button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
        <button className="btn danger" onClick={() => nav('/')}>Leave</button>
      </div>
    </div>
  )
}
