/*! © 2026 Click Digital Agency. All rights reserved. Unauthorized copying or reuse is prohibited. */
/* =====================================================================
   DENTIST DIARIES — SITE SETTINGS
   Everything the clinic may need to change lives in this one file.
   ===================================================================== */
window.DD_CONFIG = {
  /* Booking requests are sent here, on the final step only.
     International format, digits only (Egypt = 20). */
  whatsapp: "201069995861",
  phoneDisplay: "+20 106 999 5861",
  phoneTel: "+201069995861",

  instagram: "https://www.instagram.com/dentistdiaries/",
  threads: "https://www.threads.com/@dentistdiaries",

  /* ---------------------------------------------------------------
     CLINIC BRANCHES
     Add one object per branch. With 2+ branches, the booking flow
     asks the parent which clinic they want.
     days: 0 = Sunday … 6 = Saturday   (default: closed Friday)
     open / close: 24h "HH:MM"          slotMinutes: gap between times
     mapUrl: Google Maps share link (leave "" to hide the button)
     --------------------------------------------------------------- */
  branches: [
    {
      id: "main",
      name: { en: "Dentist Diaries Clinic", ar: "عيادة Dentist Diaries" },
      area: { en: "Egypt", ar: "مصر" },
      address: {
        en: "Exact address and directions are sent with your booking confirmation.",
        ar: "العنوان بالتفصيل والاتجاهات بتوصلك مع تأكيد الحجز."
      },
      mapUrl: "",
      days: [6, 0, 1, 2, 3, 4],
      open: "12:00",
      close: "21:00",
      slotMinutes: 30
    }
  ],

  /* ---------------------------------------------------------------
     PAYMENTS
     Leave a value "" and the site tells parents the details will be
     sent on WhatsApp after their slot is confirmed.
     cardLink: a Paymob / Kashier / Fawry / Stripe payment link.
     It powers Visa/Mastercard, Apple Pay and Google Pay online.
     --------------------------------------------------------------- */
  payments: {
    instapay: { address: "", number: "" },   // e.g. address: "nadine@instapay", number: "010…"
    vodafoneCash: { number: "" },            // e.g. "010…"
    cardLink: ""
  },

  /* Consultation fee in EGP, e.g. 400. null = "confirmed before treatment". */
  consultationFee: null
};
