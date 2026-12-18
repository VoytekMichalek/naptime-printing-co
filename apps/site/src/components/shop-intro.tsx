import { Gift, Heart, MessageCircle } from "lucide-react";

const steps = [
  {
    title: "Choose your print",
    description: "Choose a product below.",
    Icon: Heart,
    colour: "pink",
  },
  {
    title: "Send your details",
    description: "Message us your names and colours for a quote.",
    Icon: MessageCircle,
    colour: "lilac",
  },
  {
    title: "Pickup or postage",
    description: "Collect from Morningside or have it posted.",
    Icon: Gift,
    colour: "mint",
  },
];

export function ShopIntro() {
  return (
    <section className="shop-intro shell" aria-labelledby="welcome-title">
      <div className="intro-copy">
        <h1 id="welcome-title">
          Personalised
          <br />
          prints & gifts in
          <br />
          <span>3 easy steps.</span>
        </h1>
      </div>
      <ol className="intro-steps" aria-label="How to order">
        {steps.map(({ title, description, Icon, colour }, index) => (
          <li key={title}>
            <span
              className={`step-bubble step-bubble-${colour}`}
              aria-hidden="true"
            >
              <Icon size={34} strokeWidth={1.7} />
              <span className="step-number">{index + 1}</span>
            </span>
            <div>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
