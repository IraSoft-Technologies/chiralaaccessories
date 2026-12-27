"use client";

import React, { useState } from "react";
import { Upload, X } from "lucide-react";
import { Input, Label } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

export function ImageUploadField({
  label = "Image",
  value,
  onChange,
  placeholder = "Upload image or paste URL (https://... or /images/...)",
}: {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
}) {
  const { notify } = useAppContext();
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Image upload failed", "error");
        return;
      }
      onChange(json.data.url);
      notify("Image uploaded!", "success");
    } catch {
      notify("Upload request failed.", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1"
        />
        <label className="h-10 px-4 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#1E3E69] shrink-0">
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Uploading…" : "Upload"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            className="hidden"
          />
        </label>
      </div>
      {value && (
        <div className="relative inline-block">
          <img
            src={value}
            alt="Preview"
            className="h-20 w-32 rounded-xl object-cover border border-slate-200 bg-[#F3F5F8]"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear image"
            className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer shadow"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
