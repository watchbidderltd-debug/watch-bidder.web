import MessagesView from "@/components/messages/MessagesView";

export default function SellerMessagesPage() {
  return (
    <MessagesView
      role="seller"
      emptyText="When a dealer places a bid on your watch or you accept a deal, your conversations will appear here."
    />
  );
}
