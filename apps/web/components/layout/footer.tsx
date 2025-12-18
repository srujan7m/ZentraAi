import Link from "next/link"
import { ZentraLogo } from "@/components/ui/zentra-logo"

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/30">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ZentraLogo className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold font-display">Zentra</span>
            </Link>
            <p className="text-sm text-muted-foreground">
              AI-powered learning platform for personalized education journeys.
            </p>
          </div>

          <div>
            <h3 className="font-semibold font-display mb-3 text-foreground">Product</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/assessment" className="hover:text-foreground transition-colors">
                  Assessment
                </Link>
              </li>
              <li>
                <Link href="/roadmap" className="hover:text-foreground transition-colors">
                  Roadmap
                </Link>
              </li>
              <li>
                <Link href="/interview" className="hover:text-foreground transition-colors">
                  Interview Prep
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold font-display mb-3 text-foreground">Resources</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/dashboard" className="hover:text-foreground transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-foreground transition-colors">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-foreground transition-colors">
                  API
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-3 text-foreground">Legal</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="#" className="hover:text-foreground transition-colors">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-foreground transition-colors">
                  Terms
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border mt-8 pt-8 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Zentra. Built with 💛 for learning.
        </div>
      </div>
    </footer>
  )
}
