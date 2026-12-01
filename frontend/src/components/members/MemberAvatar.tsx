import { getNameInitials } from '@/utils/getNameInitials';

type MemberAvatarSize = 'sm' | 'md';

const SIZE_CLASSES: Record<MemberAvatarSize, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
};

type MemberAvatarProps = {
  name: string | null | undefined;
  size?: MemberAvatarSize;
  className?: string;
};

/**
 * Círculo de iniciais para identidade visual de membro.
 * Fundo fixo #dcdae8 (pedido de produto); iniciais via getNameInitials.
 */
export function MemberAvatar({ name, size = 'md', className = '' }: MemberAvatarProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#dcdae8] font-semibold text-primary ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden
    >
      {getNameInitials(name)}
    </span>
  );
}
