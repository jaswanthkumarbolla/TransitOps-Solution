import React, { useState, useEffect } from "react";
// @ts-ignore
import defaultLogo from "./logo.png";

interface TransitOpsLogoProps {
  className?: string;
}

export default function TransitOpsLogo({ className = "w-10 h-10" }: TransitOpsLogoProps) {
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    // Check if custom logo is stored in localStorage
    const savedLogo = localStorage.getItem("transitops_custom_logo");
    if (savedLogo) {
      setCustomLogo(savedLogo);
    }

    const handleLogoUpdate = () => {
      const updatedLogo = localStorage.getItem("transitops_custom_logo");
      setCustomLogo(updatedLogo);
    };

    window.addEventListener("transitops-logo-changed", handleLogoUpdate);
    window.addEventListener("storage", handleLogoUpdate);

    return () => {
      window.removeEventListener("transitops-logo-changed", handleLogoUpdate);
      window.removeEventListener("storage", handleLogoUpdate);
    };
  }, []);

  if (customLogo) {
    return (
      <img 
        src={customLogo} 
        alt="TransitOps Custom Logo" 
        className={`${className} object-contain rounded-lg`} 
        referrerPolicy="no-referrer"
      />
    );
  }

  if (!useFallback) {
    return (
      <img 
        src={defaultLogo} 
        alt="TransitOps Logo" 
        className={`${className} object-contain rounded`} 
        referrerPolicy="no-referrer"
        onError={() => setUseFallback(true)}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="transitops-logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#05F2C7" />
          <stop offset="35%" stopColor="#25A9E0" />
          <stop offset="70%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      {/* Outer loop of the 'D' and top bar of 'T' as a single continuous path */}
      <path
        d="M 12,22 L 54,22 C 70.5,22 84,35.5 84,52 C 84,68.5 70.5,82 54,82 L 54,82 C 37.5,82 24,68.5 24,52 C 24,43.5 27.5,36 33,31"
        stroke="url(#transitops-logo-grad)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner stem of the 'T' */}
      <path
        d="M 48,22 L 48,72"
        stroke="url(#transitops-logo-grad)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
