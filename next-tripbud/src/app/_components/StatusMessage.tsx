import Link from "next/link";

interface StatusMessageProps {
  kind: "error" | "success";
  message: string;
  linkHref?: string;
  linkLabel?: string;
}

export function StatusMessage({
  kind,
  message,
  linkHref,
  linkLabel,
}: StatusMessageProps) {
  const colorClass =
    kind === "error" ? "text-[#8b0000]" : "text-[#006400]";

  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`text-sm font-medium mt-2 ${colorClass}`}
      data-testid={`status-${kind}`}
    >
      {message}
      {linkHref && linkLabel ? (
        <>
          {" "}
          <Link href={linkHref} className="underline font-semibold">
            {linkLabel}
          </Link>
        </>
      ) : null}
    </p>
  );
}
