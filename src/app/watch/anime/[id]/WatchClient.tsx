"use client";
import TitleDetails from "@/components/TitleDetails";

export default function WatchClient({id}: {id: string}) {
  return <TitleDetails type="anime" id={id} />;
}
