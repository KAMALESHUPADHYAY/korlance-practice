import Link from "next/link";
import { Mail, MapPin, Phone, Quote } from "lucide-react";
import { KorlanceLogo } from "@/components/korlance-logo";

export function Footer() {
  return (
    <footer className="border-t border-indigo-100 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand & Founder Quote */}
          <div className="lg:col-span-5">
            <div className="inline-block rounded-2xl bg-white px-4 py-2.5 shadow-sm">
              <KorlanceLogo size="sm" />
            </div>
            <div className="mt-5 rounded-2xl border border-indigo-500/20 bg-slate-900/80 p-4">
              <div className="flex items-start gap-2.5">
                <Quote className="mt-0.5 h-5 w-5 shrink-0 text-violet-400" />
                <div>
                  <p className="text-sm italic leading-relaxed text-slate-200">
                    &ldquo;Every concept you master today is a brick in the career you are building tomorrow. Stay curious, practice daily, and turn every mistake into unstoppable momentum.&rdquo;
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-wider text-indigo-300">
                    <span>Founder: Dr. Vasu</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>CEO: Dr. Harish Kumar</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/" className="hover:text-indigo-300 transition-colors">
                  All 16 Practice Domains
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-indigo-300 transition-colors">
                  Student Dashboard
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-indigo-300 transition-colors">
                  Weekly Leaderboard
                </Link>
              </li>
              <li>
                <Link href="/bookmarks" className="hover:text-indigo-300 transition-colors">
                  Bookmarked Questions
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-indigo-300 transition-colors">
                  Sign In / Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Contact Korlance
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-indigo-400" />
                <a href="tel:9963512006" className="hover:text-white transition-colors">
                  9963512006
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-indigo-400" />
                <a
                  href="mailto:korlance256@gmail.com"
                  className="hover:text-white transition-colors"
                >
                  korlance256@gmail.com
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <span className="leading-relaxed text-slate-300">
                  Korlance, Axis Bank building, RBI layout, Kothanur Main Road, JP Nagar 7th Phase, Bengaluru, 560078.
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Korlance. All rights reserved.</p>
          <p className="font-medium text-slate-300">
            Developed by Kamalesh Upadhyay
          </p>
        </div>
      </div>
    </footer>
  );
}
