import { IBuyer } from '../../types';
import { ensureElement } from '../../utils/utils';
import { IEvents } from '../base/Events';
import { Form } from './Form';

export interface IFormOrder extends Pick<IBuyer, 'payment' | 'address'> {}

export class FormOrder extends Form<IFormOrder> {
    protected cardButton: HTMLButtonElement;
    protected cashButton: HTMLButtonElement;
    protected addressInput: HTMLInputElement;

    constructor(events: IEvents, container: HTMLFormElement) {
        super(events, container);

        this.cardButton = ensureElement<HTMLButtonElement>('button[name="card"]', this.container);
        this.cashButton = ensureElement<HTMLButtonElement>('button[name="cash"]', this.container);
        this.addressInput = ensureElement<HTMLInputElement>('input[name="address"]', this.container);

        this.cardButton.addEventListener('click', () => {
            this.onInputChange('payment', 'card');
        });

        this.cashButton.addEventListener('click', () => {
            this.onInputChange('payment', 'cash');
        });
    }

    protected isInputField(name: string): name is Extract<keyof IFormOrder, string> {
        return name === 'payment' || name === 'address';
    }

    set payment(value: string) {
        this.cardButton.classList.toggle('button_alt-active', value === 'card');
        this.cashButton.classList.toggle('button_alt-active', value === 'cash');
    }

    set address(value: string) {
        this.addressInput.value = value;
    }
}
