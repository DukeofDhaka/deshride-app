// Strings added while getting DeshRide ready for its Play Store beta. Merged
// into the main dictionaries at startup, after the rider strings and before
// the cash-beta wording (see i18n.tsx).
export const launchStrings: { bn: Record<string, string>; en: Record<string, string> } = {
  bn: {
    cancelRideConfirm: "এই রাইড বাতিল করবেন?",
    cancelRideConfirmBooked: "রাইড বাতিল করবেন? নিশ্চিত হওয়া {count} জন যাত্রীকে জানানো হবে, আর এটা আপনার বাতিলের হিসাবে গোনা হবে।",
    cancelRideYes: "হ্যাঁ, বাতিল করুন",
    keepRide: "না, রাখুন",
    completeAfterDeparture: "রাইড ছাড়ার পর ট্রিপ শেষ হিসেবে চিহ্নিত করতে পারবেন।",
    errTripNotStarted: "ট্রিপ এখনো শুরু হয়নি। রাইড ছাড়ার পর আবার চেষ্টা করুন।",
    errNotConnected: "সার্ভারে সংযোগ নেই। ইন্টারনেট চালু করে আবার চেষ্টা করুন।",
    notif_driverApproved: "আপনার ড্রাইভার প্রোফাইল যাচাই হয়েছে — আপনার রাইড এখন যাত্রীরা দেখতে পাচ্ছেন",
    notif_driverNotApproved: "আপনার ড্রাইভার প্রোফাইল যাচাই করা যায়নি — বিস্তারিত জানতে প্রোফাইল দেখুন",
    reviewPendingTitle: "আইডি যাচাই চলছে",
    reviewPendingBody: "দেশরাইড আপনার এনআইডি আর গাড়ির নম্বর প্লেট মিলিয়ে দেখছে, সাধারণত এক দিনের মধ্যে। ততক্ষণ আপনার রাইড সেভ থাকবে, কিন্তু যাত্রীরা দেখতে পাবেন না। যাচাই হলে নোটিফিকেশন পাবেন।",
    reviewPendingChip: "যাচাইয়ের অপেক্ষায় — যাত্রীরা এখনো দেখছেন না",
    reviewApprovedChip: "যাচাই করা ড্রাইভার",
    errDriverInReview: "আপনার ড্রাইভার প্রোফাইল এখনো যাচাই হচ্ছে। যাচাই হলে সিট অফার করতে পারবেন।"
  },
  en: {
    cancelRideConfirm: "Cancel this ride?",
    cancelRideConfirmBooked: "Cancel this ride? The {count} confirmed passenger(s) will be told, and it counts as a cancellation on your profile.",
    cancelRideYes: "Yes, cancel it",
    keepRide: "No, keep it",
    completeAfterDeparture: "You can mark the trip as completed once it has left.",
    errTripNotStarted: "This trip hasn't started yet. Try again once it has left.",
    errNotConnected: "Not connected to DeshRide. Check your internet and try again.",
    notif_driverApproved: "Your driver profile is approved — riders can now see your rides",
    notif_driverNotApproved: "We couldn't approve your driver profile — see your profile for details",
    reviewPendingTitle: "ID check in progress",
    reviewPendingBody: "DeshRide is checking your NID and number plate, usually within a day. Your rides are saved but riders can't see them yet. We'll notify you when you're approved.",
    reviewPendingChip: "Awaiting ID check — not visible to riders yet",
    reviewApprovedChip: "Verified driver",
    errDriverInReview: "Your driver profile is still being checked. You can offer seats once it's approved."
  }
};
