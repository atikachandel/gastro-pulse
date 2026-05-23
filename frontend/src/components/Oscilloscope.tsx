import { useRef, useEffect } from 'react'

interface OscilloscopeProps {
  analyser: AnalyserNode | null
  isActive: boolean
}

export default function Oscilloscope({ analyser, isActive }: OscilloscopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas resolution
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const width = rect.width
    const height = rect.height

    const drawWaveform = () => {
      ctx.fillStyle = '#0f1419'
      ctx.fillRect(0, 0, width, height)

      // Draw grid lines
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.08)'
      ctx.lineWidth = 1
      for (let i = 0; i < width; i += 30) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i, height)
        ctx.stroke()
      }
      for (let i = 0; i < height; i += 20) {
        ctx.beginPath()
        ctx.moveTo(0, i)
        ctx.lineTo(width, i)
        ctx.stroke()
      }

      // Center line
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.2)'
      ctx.beginPath()
      ctx.moveTo(0, height / 2)
      ctx.lineTo(width, height / 2)
      ctx.stroke()

      if (analyser && isActive) {
        // Real waveform from mic
        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        analyser.getByteTimeDomainData(dataArray)

        // Main waveform
        ctx.beginPath()
        ctx.strokeStyle = '#14b8a6'
        ctx.lineWidth = 2
        ctx.shadowColor = '#14b8a6'
        ctx.shadowBlur = 10

        const sliceWidth = width / bufferLength
        let x = 0

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0
          const y = (v * height) / 2

          if (i === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
          x += sliceWidth
        }

        ctx.stroke()

        // Glow trail
        ctx.beginPath()
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.3)'
        ctx.lineWidth = 6
        ctx.shadowBlur = 20
        x = 0

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0
          const y = (v * height) / 2

          if (i === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
          x += sliceWidth
        }

        ctx.stroke()
        ctx.shadowBlur = 0
      } else {
        // Idle sine wave animation
        const time = Date.now() / 1000
        ctx.beginPath()
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.4)'
        ctx.lineWidth = 2
        ctx.shadowColor = '#14b8a6'
        ctx.shadowBlur = 8

        for (let x = 0; x < width; x++) {
          const y =
            height / 2 +
            Math.sin(x * 0.02 + time * 2) * 8 +
            Math.sin(x * 0.05 + time * 3) * 4
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }

        ctx.stroke()
        ctx.shadowBlur = 0
      }

      animationRef.current = requestAnimationFrame(drawWaveform)
    }

    drawWaveform()

    return () => {
      cancelAnimationFrame(animationRef.current)
    }
  }, [analyser, isActive])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full"
      style={{ display: 'block' }}
    />
  )
}
