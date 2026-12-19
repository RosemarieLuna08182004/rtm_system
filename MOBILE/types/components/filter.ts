
export interface AnimatedSearchProps {
  value: string;
  onChangeText: (text: string) => void;
  // Rounded "pill" look with a search icon (Bookmarks).
  pill?: boolean;
  placeholder?: string;
}