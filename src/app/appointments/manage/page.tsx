import { PageHero } from "@/components/sections/PageHero";
import { pageMetadata } from "@/lib/seo/metadata";
import { Suspense } from "react";
import { ManageAppointmentClient } from "./ManageAppointmentClient";

export const metadata = pageMetadata({
  title: "Manage Your Appointment | Ibhan Property Management",
  description:
    "View, reschedule, or cancel your scheduled Ibhan Property Management consultation or property visit in Joka.",
  path: "/appointments/manage",
  index: false,
});

export default function ManageAppointmentPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Manage Appointment" },
        ]}
        title="Manage your appointment"
        intro="Need to move your call or flat viewing to another day? Pick a new Monday to Saturday slot or cancel below."
      />
      <section className="bg-[#F5F3EE] pb-16">
        <div className="mx-auto max-w-[920px] px-5 sm:px-8 lg:px-10">
          <Suspense
            fallback={
              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 text-base text-[#5C635A]">
                Loading your appointment details...
              </div>
            }
          >
            <ManageAppointmentClient />
          </Suspense>
        </div>
      </section>
    </>
  );
}
