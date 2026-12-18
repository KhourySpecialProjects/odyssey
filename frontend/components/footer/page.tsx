import Link from "next/link";
import { ReportBugButton } from "../debug/reportBugButton";
import { getCurrentUser } from "@/lib/auth/session";
import { FooterWave } from "./footer-wave";
import { Separator } from "../ui/separator";
import Image from "next/image";
import { DarkMode } from "../explore/dark-mode";

export default async function Footer() {
  const user = await getCurrentUser();
  const linkStyles =
    "text-xs font-normal md:text-base text-white hover:scale-105";
  return (
    <footer
      id="site-footer"
      className="relative z-50 w-full bg-[#83C1E1] dark:bg-[#3A6B85]"
    >
      <div className="flex w-full flex-col items-center">
        <FooterWave />

        <div className="-my-24 flex h-[150px] w-full flex-row justify-between bg-[#2F5569] px-6 pb-6 md:px-16">
          <div className="flex w-1/2 flex-row justify-start gap-4 md:w-1/4">
            <Separator
              orientation={"vertical"}
              className="h-full w-[1.5px] bg-slate-200 dark:bg-slate-200"
            />
            <div className="flex flex-col items-center justify-between py-2">
              <Link className={linkStyles} href="/about">
                About Odyssey
              </Link>
              <Link className={linkStyles} href="/features">
                What&apos;s new
              </Link>
              <Link className={linkStyles} href="/docs">
                Documentation
              </Link>
              <Link className={linkStyles} href="/contributors">
                Contributors
              </Link>
            </div>
          </div>
          <div className="hidden w-1/2 items-center justify-center md:flex">
            <Link href="/">
              <Image
                src={"/circular_logo.svg"}
                alt="Khoury Odyssey Logo"
                width={100}
                height={100}
                className="hover:scale-105"
              />
            </Link>
          </div>
          <div className="flex w-1/2 flex-col items-end justify-center gap-3 md:w-1/4">
            <div className="flex flex-row items-center gap-2">
              <Link
                href="https://github.com/KhourySpecialProjects/odyssey"
                role="link"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Image
                  src={"/github.svg"}
                  alt="Odyssey Github Repo"
                  width={40}
                  height={40}
                  className="hover:scale-105"
                />
              </Link>
              <DarkMode className="" />
            </div>
            <ReportBugButton user={user} />
          </div>
        </div>
      </div>
    </footer>
  );
}
