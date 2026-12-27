import { ChevronDown } from "lucide-react";

const questions = [
  {
    question: "What is RentSure?",
    answer: "RentSure is a rental trust platform for renters, landlords, and agents in Nigeria. It helps renters organise rental information and share a Rent Score report, while property teams can manage properties, review applicants, and track payment records.",
  },
  {
    question: "How is my Rent Score calculated?",
    answer: "The 0–900 Rent Score combines configured signals across identity and verification, rent and utility payments, renter behaviour, rental stability, employment stability, and landlord references. The score reflects information recorded in RentSure; it is not a guarantee that rent will be paid or a substitute for your own assessment.",
  },
  {
    question: "Is RentSure free?",
    answer: "RentSure is evaluating free renter accounts, paid Rent Score reports, and plans for property teams. The business model and public prices have not been finalised, so check this page for updates before making a purchase decision.",
  },
  {
    question: "Can landlords see my personal information?",
    answer: "Your report is not automatically shared with every landlord. When you choose to share a Rent Score report, it can include your name, email, phone number, address or location, score details, and linked rental cases. Review the recipient and report details before sharing. A linked property score request must be accepted before you share that report.",
  },
  {
    question: "How do I verify my identity?",
    answer: "Sign in, open your renter profile, and submit your 11-digit NIN or BVN. RentSure records the submitted number and its verification status in your profile. The current flow does not check the number against an external government registry, so do not treat that status as an independent registry confirmation.",
  },
  {
    question: "Can I dispute my Rent Score?",
    answer: "There is not currently a dedicated score-dispute workflow. If information is wrong, update the relevant profile or payment record where available, then contact RentSure support at info@rentsureng.com with the details so the team can review your concern.",
  },
  {
    question: "Can agents use RentSure?",
    answer: "Yes. Agents can create an agent account to manage properties, review applicants, handle rental workflows, and use Rent Score information shared by renters.",
  },
  {
    question: "Is RentSure available across Nigeria?",
    answer: "RentSure is built for Nigeria and supports Nigerian state and location details. What you can review depends on the information renters provide and the properties and rental participants using RentSure; rental histories are not automatically available for every person or property.",
  },
];

export function LandingFaq() {
  return (
    <section id="faq" className="landing-reveal landing-faq-section">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="landing-faq-heading"><p>Frequently asked questions</p><h2>Good questions deserve clear answers.</h2><span>Learn how RentSure works, what gets shared, and what to expect while the business model takes shape.</span></div>
        <div className="landing-faq-list">{questions.map(({ question, answer }, index) => <details className="landing-faq-item" key={question} open={index === 0}><summary><span>{question}</span><ChevronDown aria-hidden="true" /></summary><div className="landing-faq-answer"><p>{answer}</p>{question === "Can I dispute my Rent Score?" && <a href="mailto:info@rentsureng.com">Contact RentSure support</a>}</div></details>)}</div>
        <p className="landing-faq-note">Need help with a specific account? <a href="mailto:info@rentsureng.com">Contact RentSure support</a>.</p>
      </div>
    </section>
  );
}
