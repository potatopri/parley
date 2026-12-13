import { useCallback, useEffect, useRef, useState } from 'react'

const env = import.meta.env
const WS_URL: string = env.VITE_WS_URL ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:8080`

// STUN alone fails for ~15-20% of networks. Set VITE_TURN_* to a TURN server (e.g. coturn) for production.
const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }]
if (env.VITE_TURN_URL) iceServers.push({ urls: env.VITE_TURN_URL, username: env.VITE_TURN_USER, credential: env.VITE_TURN_PASS })

export type CallState = 'connecting' | 'waiting' | 'connected' | 'full' | 'error'

export function useCall(room: string, local: MediaStream | null, active: boolean) {
  const [remote, setRemote] = useState<MediaStream | null>(null)
  const [state, setState] = useState<CallState>('connecting')
  const pcRef = useRef<RTCPeerConnection | null>(null)

  useEffect(() => {
    if (!active || !local) return
    const ws = new WebSocket(WS_URL)
    let pc: RTCPeerConnection | null = null
    const send = (m: object) => ws.readyState === 1 && ws.send(JSON.stringify(m))

    const makePC = () => {
      pc?.close()
      const p = new RTCPeerConnection({ iceServers })
      pc = p
      pcRef.current = p
      local.getTracks().forEach((t) => p.addTrack(t, local))
      p.ontrack = (e) => setRemote(e.streams[0])
      p.onicecandidate = (e) => e.candidate && send({ type: 'signal', data: { candidate: e.candidate } })
      p.onconnectionstatechange = () => {
        if (p.connectionState === 'connected') setState('connected')
        if (p.connectionState === 'failed') setState('error')
      }
      return p
    }

    const handle = async (m: any) => {
      if (m.type === 'waiting') setState('waiting')
      else if (m.type === 'full') setState('full')
      else if (m.type === 'peer-joined') {
        setState('connecting')
        const p = makePC()
        await p.setLocalDescription(await p.createOffer())
        send({ type: 'signal', data: { sdp: p.localDescription } })
      } else if (m.type === 'peer-left') {
        pc?.close(); pc = null; setRemote(null); setState('waiting')
      } else if (m.type === 'signal') {
        const d = m.data
        if (d.sdp?.type === 'offer') {
          const p = makePC()
          await p.setRemoteDescription(d.sdp)
          await p.setLocalDescription(await p.createAnswer())
          send({ type: 'signal', data: { sdp: p.localDescription } })
        } else if (d.sdp) await pc?.setRemoteDescription(d.sdp)
        else if (d.candidate) await pc?.addIceCandidate(d.candidate)
      }
    }

    // Process messages strictly in order so ICE candidates never beat the offer.
    let chain: Promise<unknown> = Promise.resolve()
    ws.onopen = () => send({ type: 'join', room })
    ws.onerror = () => setState('error')
    ws.onmessage = (ev) => { chain = chain.then(() => handle(JSON.parse(ev.data))).catch(console.error) }

    return () => { ws.close(); pc?.close(); pcRef.current = null; setRemote(null); setState('connecting') }
  }, [room, local, active])

  const replaceVideo = useCallback(async (track: MediaStreamTrack) => {
    const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video')
    await sender?.replaceTrack(track)
  }, [])

  return { remote, state, replaceVideo }
}
