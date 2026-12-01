import Link from 'next/link';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

type UserAvatarProps = {
  user: {
    picture?: string | null;
    name?: string | null;
  };
};

// Auth0 は Gravatar を s=480 で返すため、表示サイズ（高DPI考慮で2倍）に合わせて縮める
export function resizeAvatarUrl(
  url: string | null | undefined,
  px: number,
): string | undefined {
  if (!url) return undefined;
  if (!url.includes('gravatar.com/avatar/')) return url;
  return url.replace(/([?&])s=\d+/, `$1s=${px}`);
}

export function UserAvatar({ user }: UserAvatarProps) {
  return (
    <Link href="/account" aria-label="アカウント">
      <Avatar>
        <AvatarImage src={resizeAvatarUrl(user.picture, 80)} alt="" />
        <AvatarFallback>{user?.name}</AvatarFallback>
      </Avatar>
    </Link>
  );
}
