import './scss/styles.scss';
import { EventEmitter } from './components/base/Events';
import { API_URL, CDN_URL } from './utils/constants';
import { Products } from './components/Models/Products';
import { Cart } from './components/Models/Cart';
import { Buyer } from './components/Models/Buyer';
import { LarekApi } from './components/Communication/LarekApi';
import { Api } from './components/base/Api';
import { Page } from './components/View/Page';
import { Header } from './components/View/Header';
import { Modal } from './components/View/Modal';
import { Basket } from './components/View/Basket';
import { CardCatalog } from './components/View/CardCatalog';
import { CardPreview } from './components/View/CardPreview';
import { CardBasket } from './components/View/CardBasket';
import { FormOrder } from './components/View/FormOrder';
import { FormContacts } from './components/View/FormContacts';
import { Success } from './components/View/Success';
import { IProduct } from './types';
import { cloneTemplate, ensureElement } from './utils/utils';

// 1. Инициализация брокера событий и коммуникации
const events = new EventEmitter();
const baseApi = new Api(API_URL);
const larekApi = new LarekApi(baseApi);

// 2. Создание моделей данных с передачей брокера событий
const productsModel = new Products(events);
const cartModel = new Cart(events);
const buyerModel = new Buyer(events);

// 3. Создание глобальных элементов представления
const page = new Page(ensureElement<HTMLElement>('.page'));
const header = new Header(events, ensureElement<HTMLElement>('.header'));
const modal = new Modal(ensureElement<HTMLElement>('#modal-container'));

// Шаблоны компонентов
const catalogCardTemplate = ensureElement<HTMLTemplateElement>('#card-catalog');
const previewCardTemplate = ensureElement<HTMLTemplateElement>('#card-preview');
const basketCardTemplate = ensureElement<HTMLTemplateElement>('#card-basket');
const basketTemplate = ensureElement<HTMLTemplateElement>('#basket');
const orderTemplate = ensureElement<HTMLTemplateElement>('#order');
const contactsTemplate = ensureElement<HTMLTemplateElement>('#contacts');
const successTemplate = ensureElement<HTMLTemplateElement>('#success');

// Переиспользуемые экземпляры представлений
const basketView = new Basket(events, cloneTemplate(basketTemplate));
const orderForm = new FormOrder(events, cloneTemplate(orderTemplate));
const contactsForm = new FormContacts(events, cloneTemplate(contactsTemplate));
const cardPreview = new CardPreview(cloneTemplate(previewCardTemplate), events);
const success = new Success(cloneTemplate(successTemplate), {
    onClick: () => modal.close(),
});

// ==========================================
// СВЯЗЫВАНИЕ МОДЕЛЕЙ И ПРЕДСТАВЛЕНИЙ (MVP)
// ==========================================

// Изменился каталог товаров -> рендерим карточки на странице
events.on('products:changed', () => {
    const cards = productsModel.getItems().map((item) => {
        const card = new CardCatalog(cloneTemplate(catalogCardTemplate), {
            onClick: () => events.emit('card:select', item),
        });
        return card.render({
            title: item.title,
            image: { src: `${CDN_URL}${item.image}`, alt: item.title },
            category: item.category,
            price: item.price,
        });
    });
    page.render({ catalog: cards });
});

// Клик по карточке в каталоге -> установка превью
events.on('card:select', (item: IProduct) => {
    productsModel.setPreview(item);
});

// Изменился товар для превью -> открываем модальное окно с подробным описанием
events.on('preview:changed', () => {
    const item = productsModel.getPreview();
    if (!item) return;

    const isInCart = cartModel.hasItem(item.id);
    const isPriceNull = item.price === null;
    const buttonText = isPriceNull ? 'Недоступно' : isInCart ? 'Удалить из корзины' : 'Купить';

    modal.render({
        content: cardPreview.render({
            title: item.title,
            image: { src: `${CDN_URL}${item.image}`, alt: item.title },
            category: item.category,
            description: item.description,
            price: item.price,
            buttonText,
            buttonDisabled: isPriceNull,
        }),
    });
});

// Клик по кнопке действия в превью (добавить / удалить из корзины)
events.on('card:action', () => {
    const item = productsModel.getPreview();
    if (!item) return;

    if (cartModel.hasItem(item.id)) {
        cartModel.removeItem(item);
    } else {
        cartModel.addItem(item);
    }
    modal.close();
});

// Обработка клика по кнопке удаления товара из корзины
events.on<{ item: IProduct }>('basket:remove-click', ({ item }) => {
    cartModel.removeItem(item);
});

// Изменилась корзина -> обновляем счётчик в шапке, список товаров и общую стоимость
events.on('cart:changed', () => {
    header.render({ counter: cartModel.getCount() });

    const basketItems = cartModel.getItems().map((item, index) => {
        const card = new CardBasket(cloneTemplate(basketCardTemplate), {
            onClick: () => events.emit('basket:remove-click', { item }),
        });
        return card.render({
            title: item.title,
            price: item.price,
            index: index + 1,
        });
    });

    basketView.render({
        items: basketItems,
        total: cartModel.getTotalPrice(),
        buttonDisabled: cartModel.getCount() === 0,
    });
});

// Открытие корзины из шапки сайта
events.on('basket:open', () => {
    modal.render({ content: basketView.render({}) });
});

// Открытие первого шага оформления заказа
events.on('order:open', () => {
    modal.render({ content: orderForm.render({}) });
});

// Изменение полей на любом из шагов форм
events.on(/^order\..*?:change/, (data: { field: string; value: string }) => {
    buyerModel.setData({ [data.field]: data.value });
});

events.on(/^contacts\..*?:change/, (data: { field: string; value: string }) => {
    buyerModel.setData({ [data.field]: data.value });
});

// Изменение данных покупателя -> валидация модели и обновление состояния форм
events.on('buyer:changed', () => {
    const { payment, address, email, phone } = buyerModel.getData();
    const errors = buyerModel.validate();

    orderForm.render({
        payment,
        address,
        valid: !errors.payment && !errors.address,
        errors: [errors.payment, errors.address].filter(Boolean).join('; '),
    });

    contactsForm.render({
        email,
        phone,
        valid: !errors.email && !errors.phone,
        errors: [errors.email, errors.phone].filter(Boolean).join('; '),
    });
});

// Сабмит Шага 1 -> переход на Шаг 2 (Контакты: Email и Телефон)
events.on('order:submit', () => {
    modal.render({ content: contactsForm.render({}) });
});

// Сабмит Шага 2 -> отправка заказа на сервер через LarekApi
events.on('contacts:submit', () => {
    const buyerData = buyerModel.getData();
    const orderRequest = {
        ...buyerData,
        total: cartModel.getTotalPrice(),
        items: cartModel.getItems().map((item) => item.id),
    };

    larekApi
        .postOrder(orderRequest)
        .then(({ total }) => {
            cartModel.clear();
            buyerModel.clear();
            success.total = total;
            modal.render({ content: success.render({}) });
        })
        .catch((error: unknown) => {
            console.error('Ошибка при оформлении заказа:', error);
        });
});

// Инициализация начального состояния моделей
cartModel.clear();
buyerModel.clear();

// 4. Загрузка исходных данных каталога с сервера
larekApi
    .getProductList()
    .then((response) => {
        productsModel.setItems(response.items);
    })
    .catch((err) => {
        console.error('Ошибка при получении каталога с сервера:', err);
    });
