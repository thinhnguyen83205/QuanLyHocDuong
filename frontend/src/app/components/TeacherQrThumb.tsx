import { useEffect, useState } from "react";
import { api } from "../../lib/api";

type TeacherQrThumbProps = {
  teacherId: number;
  className?: string;
};

export function TeacherQrThumb({ teacherId, className }: TeacherQrThumbProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    let objectUrl: string | null = null;
    let dead = false;

    api
      .get(`teachers/${teacherId}/qr`, { responseType: "blob", signal: ctrl.signal })
      .then((res) => {
        if (dead) return;
        objectUrl = URL.createObjectURL(res.data);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!dead) setSrc(null);
      });

    return () => {
      dead = true;
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setSrc(null);
    };
  }, [teacherId]);

  if (!src) {
    return <span className={`text-xs text-gray-400 ${className ?? ""}`}>—</span>;
  }

  return (
    <img
      src={src}
      alt=""
      className={className ?? "h-12 w-12 rounded border border-gray-200 bg-white object-contain"}
    />
  );
}
