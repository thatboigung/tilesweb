import { useEffect, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

interface Tile {
  id: number;
  lane: number;
  y: number;
  speed: number;
}

interface Tile {
  id: number;
  lane: number;
  xOffset: number;
  y: number;
  height: number;
  color: string;
  speed: number;
}

const LANE_COLORS = [
  ["rgba(59, 130, 246, 0.8)", "rgba(37, 99, 235, 0.8)", "rgba(29, 78, 216, 0.8)"], // Lane 0: Blues
  ["rgba(34, 197, 94, 0.8)", "rgba(22, 163, 74, 0.8)", "rgba(21, 128, 61, 0.8)"], // Lane 1: Greens
  ["rgba(234, 179, 8, 0.8)", "rgba(202, 138, 4, 0.8)", "rgba(161, 98, 7, 0.8)"], // Lane 2: Yellows
  ["rgba(239, 68, 68, 0.8)", "rgba(220, 38, 38, 0.8)", "rgba(185, 28, 28, 0.8)"], // Lane 3: Reds
];

export function GameCanvas({ frequency, isPlaying, sensitivity, complexity }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tilesRef = useRef<Tile[]>([]);
  const lastWindowTimeRef = useRef<number>(0);
  const pitchBufferRef = useRef<number[]>([]);
  const nextTileIdRef = useRef<number>(0);

  const getLaneFromPitch = (freq: number) => {
    let lane = 0;
    if (freq < 250) lane = 0;
    else if (freq < 450) lane = 1;
    else if (freq < 700) lane = 2;
    else lane = 3;

    // Probabilistic Lane Shift (10% chance)
    if (Math.random() < 0.1) {
      const shift = Math.random() < 0.5 ? -1 : 1;
      lane = Math.max(0, Math.min(3, lane + shift));
    }
    return lane;
  };

  useEffect(() => {
    if (!isPlaying) {
      tilesRef.current = [];
      pitchBufferRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const update = () => {
      const now = performance.now();
      const windowSize = complexity * 1000;

      if (frequency > 0) {
        pitchBufferRef.current.push(frequency);
      }

      if (now - lastWindowTimeRef.current >= windowSize) {
        if (pitchBufferRef.current.length > 0) {
          const avgFreq = pitchBufferRef.current.reduce((a, b) => a + b, 0) / pitchBufferRef.current.length;
          
          if (avgFreq > 0) {
            const lane = getLaneFromPitch(avgFreq);
            const laneWidth = canvas.width / 4;
            const tileWidth = laneWidth - 30; // Leave room for jitter
            const xOffset = Math.random() * (laneWidth - tileWidth);
            const height = 40 + Math.random() * 40;
            const colors = LANE_COLORS[lane];
            const color = colors[Math.floor(Math.random() * colors.length)];

            tilesRef.current.push({
              id: nextTileIdRef.current++,
              lane,
              xOffset,
              y: 0,
              height,
              color,
              speed: 5,
            });
          }
          pitchBufferRef.current = [];
        }
        lastWindowTimeRef.current = now;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 2;
      const laneWidth = canvas.width / 4;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * laneWidth, 0);
        ctx.lineTo(i * laneWidth, canvas.height);
        ctx.stroke();
      }

      const tileWidth = laneWidth - 30;
      const gap = 5;

      tilesRef.current = tilesRef.current.filter((tile) => {
        tile.y += tile.speed;
        
        ctx.fillStyle = tile.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = tile.color.replace("0.8", "0.5");
        ctx.fillRect(
          tile.lane * laneWidth + tile.xOffset,
          tile.y,
          tileWidth,
          tile.height - gap
        );
        ctx.shadowBlur = 0;

        return tile.y < canvas.height + tile.height;
      });

      animationFrameId = requestAnimationFrame(update);
    };

    update();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, frequency, sensitivity, complexity]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[400px] bg-black/60 rounded-xl overflow-hidden border border-border/50">
        <canvas
          ref={canvasRef}
          width={600}
          height={400}
          className="w-full h-full"
        />
        
        {/* Lane Labels */}
        <div className="absolute bottom-2 inset-x-0 grid grid-cols-4 text-center pointer-events-none">
          <span className="text-[10px] font-mono opacity-30">BASS</span>
          <span className="text-[10px] font-mono opacity-30">MID-L</span>
          <span className="text-[10px] font-mono opacity-30">MID-H</span>
          <span className="text-[10px] font-mono opacity-30">HIGH</span>
        </div>
      </div>
    </div>
  );
}
