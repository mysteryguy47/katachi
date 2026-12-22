import type { Metadata } from "next";
import { NameLamp } from "@/components/admin/name-lamp";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Names" };

const HEADING = "font-display text-2xl leading-tight";

/** Named as Bambu Studio names them, under the tab each one is on. */
const SETTINGS = [
  ["Others, Spiral vase", "On, and Yes to what it asks"],
  ["Others, Brim type", "Outer brim only"],
  ["Quality, Outer wall line width", "0.6 mm"],
  ["Strength, Bottom shell layers", "0"],
];

export default async function AdminNames() {
  await requireAdmin();
  return (
    <div>
      <NameLamp>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Names</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">
          When someone asks for a lamp of their own name, type it here for the two files that print it: the shade, as
          they saw it on the site, and the stand that holds the light.
        </p>
      </NameLamp>
      <div className="mt-14 grid gap-12 md:grid-cols-2 md:gap-16">
        <section>
          <h2 className={HEADING}>Printing the shade</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            It prints as one unbroken line, in an hour to an hour and a half. Start from 0.20mm Standard in Bambu Studio
            and change these four.
          </p>
          <dl className="mt-5 divide-y divide-line border-y border-line text-[15px]">
            {SETTINGS.map(([setting, value]) => (
              <div key={setting} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3.5">
                <dt className="text-ink-soft">{setting}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2 className={HEADING}>Printing the stand</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            In black, with nothing changed and no supports. The light from Bambu&rsquo;s LED Lamp Kit 001 presses in from
            underneath, its cable leaves through the slot, and the shade sits on top.
          </p>
          <p className="mt-4 leading-relaxed text-ink-soft">
            Print one and try your light in it before you promise anyone a lamp.
          </p>
        </section>
      </div>
    </div>
  );
}
