import MessagesView from "@/components/messages/MessagesView";

export default function DealerMessagesPage() {
  return (
    <MessagesView
      role="dealer"
      emptyText="When you interact with a seller or win an auction, your conversations will appear here."
    />
  );
}
