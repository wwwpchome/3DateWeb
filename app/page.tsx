"use client";

import dynamic from "next/dynamic";

const Studio = dynamic(() => import("@/components/Studio"), {
  ssr: false,
  loading: () => <div className="boot">正在铺开约会现场…</div>,
});

export default function Page() {
  return <Studio />;
}
