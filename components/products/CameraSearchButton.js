"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Upload } from "lucide-react";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 10 * 1024 * 1024;

export function CameraSearchButton({ onFileSelected, disabled = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef(null);
  const cameraInputRef = useRef(null);
  const uploadInputRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setMenuOpen(false);
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      onFileSelected?.({
        file: null,
        error: "Please choose a PNG, JPEG, or WebP image.",
      });
      return;
    }

    if (file.size > MAX_BYTES) {
      onFileSelected?.({
        file: null,
        error: "Image must be 10 MB or smaller.",
      });
      return;
    }

    onFileSelected?.({ file, error: null });
  };

  return (
    <div className="camera-search-wrap" ref={wrapperRef}>
      <button
        type="button"
        className={`camera-search-trigger ${menuOpen ? "is-open" : ""}`}
        aria-label="Search by camera or uploaded photo"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title="Search by photo"
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
      >
        <Camera size={18} aria-hidden="true" />
      </button>

      {menuOpen && (
        <div
          className="camera-search-menu"
          role="menu"
          aria-label="Visual image search options"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera size={16} aria-hidden="true" />
            <span>Take a photo</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => uploadInputRef.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />
            <span>Upload image</span>
          </button>
        </div>
      )}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        capture="environment"
        className="sr-only"
        onChange={handleFileChange}
        tabIndex={-1}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={handleFileChange}
        tabIndex={-1}
      />
    </div>
  );
}
