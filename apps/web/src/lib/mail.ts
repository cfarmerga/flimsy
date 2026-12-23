import nodemailer from "nodemailer";
import { readConfig } from "./config";

const UNITS = [
  { seconds: 3600, name: "hour" },
  { seconds: 60, name: "minute" },
  { seconds: 1, name: "second" },
];

// The largest unit that divides the lifetime exactly: 86400 is "24 hours".
export const formatLifetime = (seconds: number): string => {
  const unit = UNITS.find((candidate) => seconds % candidate.seconds === 0) ?? UNITS[2];
  const count = seconds / unit.seconds;
  return `${count} ${unit.name}${count === 1 ? "" : "s"}`;
};

// Nothing the person typed goes into the text, so the email can't be used to deliver someone else's message.
export const sendVerificationMail = async (to: string, link: string): Promise<void> => {
  const { smtp, mailFrom, verifyTtlSeconds } = readConfig();
  const transport = nodemailer.createTransport({
    ...smtp,
    secure: false,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
  });
  await transport.sendMail({
    from: mailFrom,
    to,
    subject: "Verify your Flimsy email",
    text: [
      "Follow this link to verify your email address:",
      link,
      `The link expires in ${formatLifetime(verifyTtlSeconds)}.`,
      "After verification, your account waits for an administrator to approve it before you can use Flimsy.",
    ].join("\n\n"),
  });
};
