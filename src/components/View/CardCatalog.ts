import { ICardActions } from '../../types';
import { categoryMap } from '../../utils/constants';
import { ensureElement } from '../../utils/utils';
import { Card, ICard } from './Card';

export interface IImageData {
    src: string;
    alt: string;
}

export interface ICardCatalog extends ICard {
    image: IImageData;
    category: string;
}

export class CardCatalog<T extends ICardCatalog = ICardCatalog> extends Card<T> {
    protected imageElement: HTMLImageElement;
    protected categoryElement: HTMLElement;

    constructor(container: HTMLElement, actions?: ICardActions) {
        super(container);

        this.imageElement = ensureElement<HTMLImageElement>('.card__image', this.container);
        this.categoryElement = ensureElement<HTMLElement>('.card__category', this.container);

        if (actions?.onClick) {
            this.container.addEventListener('click', actions.onClick);
        }
    }

    set image(value: IImageData) {
        this.setImage(this.imageElement, value.src, value.alt);
    }

    set category(value: string) {
        this.categoryElement.textContent = value;
        Object.values(categoryMap).forEach((className) => {
            this.categoryElement.classList.remove(className);
        });

        if (Object.prototype.hasOwnProperty.call(categoryMap, value)) {
            const modifier = categoryMap[value as keyof typeof categoryMap];
            if (modifier) {
                this.categoryElement.classList.add(modifier);
            }
        }
    }
}
