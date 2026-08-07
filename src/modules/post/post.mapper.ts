import type { PictureUrlBuilder } from "@/modules/picture/picture.types";
import { PostWithTranslations } from "./post.repository";

function to_base(post: PostWithTranslations, pictures: PictureUrlBuilder) {
  return {
    id: post.id,
    type: post.type,
    picture: pictures.to_picture(post.picture),
    gallery: pictures.to_gallery(post.gallery),
    status: post.status,
    published_at: post.published_at,
    sort_number: post.sort_number,
  };
}

/**
 * В списке текста нет — двадцать статей в ленте потянули бы двадцать полных
 * текстов. Тело статьи приходит только в карточке, см. to_post_view.
 */
export function to_post_list_item(
  post: PostWithTranslations,
  pictures: PictureUrlBuilder,
) {
  return {
    ...to_base(post, pictures),
    translations: post.translations.map((translation) => ({
      language: translation.language,
      title: translation.title,
    })),
  };
}

export function to_post_view(
  post: PostWithTranslations,
  pictures: PictureUrlBuilder,
) {
  return {
    ...to_base(post, pictures),
    translations: post.translations.map((translation) => ({
      language: translation.language,
      title: translation.title,
      content: translation.content,
    })),
  };
}
