import { redirect } from "next/navigation"
import { config } from "@/lib/config"

export default function RootPage() {
  // Company "/" is rewritten in middleware to the marketing page (URL stays /).
  // This branch is only a fallback if that rewrite does not run.
  if (config.isCompanyHost) {
    redirect("/edzul.html")
  }

  redirect("/home")
}
