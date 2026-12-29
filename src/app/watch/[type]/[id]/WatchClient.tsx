"use client";
import TitleDetails from "@/components/TitleDetails";

export default function WatchClient({type,id}: {type: string; id: string}) {
  return <TitleDetails type={type === "movie" ? "movie" : type === "anime" ? "anime" : "tv"} id={id} />;
}
