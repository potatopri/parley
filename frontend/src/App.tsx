import './App.css'
import { Route, BrowserRouter, Routes } from 'react-router-dom'
import { Landing } from './pages/Landing'
import { Room } from './pages/Room'
import { Sender } from './components/Sender'
import { Receiver } from './components/Receiver'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/room/:id" element={<Room />} />
        {/* original demo routes, kept as-is */}
        <Route path="/sender" element={<Sender />} />
        <Route path="/receiver" element={<Receiver />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
