import { useOutletContext } from "react-router-dom";
import type { AuthSession } from "./types/auth";
import type { SupportedCity } from "./types/city";
import type { Place } from "./types/place";
import type { UserVisitRecord, WishlistItem } from "./types/user";

export type AppContextValue = {
  city: SupportedCity;
  wishlist: WishlistItem[];
  visits: UserVisitRecord[];
  session?: AuthSession;
  onWishlist: (place: Place) => void;
  onVisited: (place: Place) => void;
  onAuthChange: () => void;
  refreshState: () => void;
};

export const useAppContext = () => useOutletContext<AppContextValue>();
