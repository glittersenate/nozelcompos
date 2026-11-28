"use client";

import { useEffect, useRef } from "react";

export function LazyVideoPlayer() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Reset and pause initially so timeline doesn't advance
    video.pause();
    video.currentTime = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Play when visible in viewport
            video.play().catch((err) => {
              console.log("Autoplay prevented or failed:", err);
            });
          } else {
            // Pause and reset timeline when out of view
            video.pause();
            video.currentTime = 0;
          }
        });
      },
      {
        threshold: 0.15, // Triggers when 15% of the video is visible
      }
    );

    observer.observe(video);

    return () => {
      observer.unobserve(video);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src="/nozel_demo.mp4"
      muted
      loop
      playsInline
      controls={false}
      className="w-full object-cover pointer-events-none"
      style={{ aspectRatio: "16/9" }}
    />
  );
}
