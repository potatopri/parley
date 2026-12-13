import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
const part = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
const newRoom = () => `${part(3)}-${part(4)}-${part(3)}`

export function Landing() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const join = (e: FormEvent) => {
    e.preventDefault()
    const id = code.trim().split('/').filter(Boolean).pop()
    if (id) nav(`/room/${id}`)
  }

  return (
    <div className="landing">
      <header className="bar">
        <span className="brand">Parley</span>
        <a href="#how">How it works</a>
      </header>

      <main className="hero">
        <div>
          <h1>Video calls that start with a link.</h1>
          <p className="lead">Open a room, send the link, talk. It runs in your browser, with no account and nothing to install.</p>
          <div className="actions">
            <button className="btn primary" onClick={() => nav(`/room/${newRoom()}`)}>Start a call</button>
            <form onSubmit={join} className="join">
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste a link or room code" aria-label="Room code" />
              <button className="btn" type="submit" disabled={!code.trim()}>Join</button>
            </form>
          </div>
        </div>
        <div className="stack" aria-hidden="true">
          <div className="tile t1"><span className="avatar" /><span className="chip">Ada</span></div>
          <div className="tile t2"><span className="avatar sm" /><span className="chip">You</span></div>
          <div className="mini"><i /><i /><i className="red" /></div>
        </div>
      </main>

      <section className="feats">
        <div><h3>Peer to peer</h3><p>Video and audio go straight between you and the other person, not through our server.</p></div>
        <div><h3>Share your screen</h3><p>Switch from camera to screen in one click, and back again.</p></div>
        <div><h3>Nothing stored</h3><p>The server only passes along connection details. No recordings, no accounts.</p></div>
      </section>

      <section id="how" className="how">
        <h2>Three steps</h2>
        <ol>
          <li><b>Start a call.</b> You get a private room link.</li>
          <li><b>Send the link.</b> Anyone with it can join, up to two people per room.</li>
          <li><b>Talk.</b> Mute, turn off your camera, or share your screen from the bar below the video.</li>
        </ol>
      </section>
      <footer className="foot">Parley · built with WebRTC</footer>
    </div>
  )
}
