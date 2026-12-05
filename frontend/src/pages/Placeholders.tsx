interface PlaceholderPageProps {
  title: string;
  description: string;
}

function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section className="page-card">
      <h1 className="page-title">{title}</h1>
      <p className="page-subtitle">{description}</p>
    </section>
  );
}

export function ChatPage() {
  return (
    <PlaceholderPage
      title="Chat"
      description="Message-yourself thread placeholder."
    />
  );
}

export function UdhaarPage() {
  return (
    <PlaceholderPage
      title="Udhaar"
      description="Udhaar ledger placeholder."
    />
  );
}

export function PromisesPage() {
  return (
    <PlaceholderPage
      title="Promises"
      description="Promises & due-date reminders placeholder."
    />
  );
}

export function ExpensesPage() {
  return (
    <PlaceholderPage
      title="Expenses"
      description="Expenses log placeholder."
    />
  );
}

export function ReviewInboxPage() {
  return (
    <PlaceholderPage
      title="Review Inbox"
      description="Low-confidence extraction review cards placeholder."
    />
  );
}
