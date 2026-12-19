import Image, { type ImageProps } from 'next/image';
import { cn } from '@/lib/utils';

type Props = Omit<ImageProps, 'fill' | 'width' | 'height'> & {
  aspectRatio?: string;
  containerClassName?: string;
};

export function ResponsiveImage({
  aspectRatio = '3 / 2',
  containerClassName,
  className,
  alt,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  ...props
}: Props) {
  return (
    <div
      className={cn('relative overflow-hidden bg-muted', containerClassName)}
      style={{ aspectRatio }}
    >
      <Image fill alt={alt} sizes={sizes} className={cn('object-cover', className)} {...props} />
    </div>
  );
}
