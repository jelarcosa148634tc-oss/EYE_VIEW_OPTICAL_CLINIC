import { createClient } from '@supabase/supabase-js';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './customer.css';
import eyeViewLogo from './assets/eye-view-logo.jpg';
import heroImage from './assets/hero.png';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const app = document.querySelector('#customer-app');

let products = [];
let categories = [];
let activeCategory = 'all';
let searchTerm = '';

const money = value => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP'
}).format(Number(value || 0));

const escapeHTML = value => String(value ?? '').replace(
  /[&<>"']/g,
  char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]
);

function renderShell() {
  app.innerHTML = `
    <header class="shop-header">
      <div class="shop-container header-inner">
        <a href="customer.html" class="brand">
          <img src="${eyeViewLogo}" alt="Eye-View Clinic">
          <span>Eye-View <small>OPTICAL CLINIC</small></span>
        </a>

        <nav class="desktop-nav">
          <a href="#home">Home</a>
          <a href="#shop">Shop</a>
          <a href="#about">About</a>
        </nav>
      </div>
    </header>

    <main>
      <section class="hero-section" id="home">
        <div class="shop-container hero-content">
          <div class="hero-copy">
            <span class="eyebrow">SEE THE DIFFERENCE</span>
            <h1>Find your perfect <span>view.</span></h1>
            <p>Explore eyewear and optical essentials designed to complement your everyday style.</p>
            <a href="#shop" class="primary-button">
              Explore Collection <i class="bi bi-arrow-right"></i>
            </a>
          </div>

          <div class="hero-image">
            <img src="${heroImage}" alt="Eye-View eyewear collection">
          </div>
        </div>
      </section>

      <section class="shop-section shop-container" id="shop">
        <div class="section-heading">
          <div>
            <span class="eyebrow">OUR COLLECTION</span>
            <h2>Explore eyewear</h2>
            <p>Find something that fits your style.</p>
          </div>

          <div class="search-box">
            <i class="bi bi-search"></i>
            <input
              id="productSearch"
              type="search"
              placeholder="Search products..."
              aria-label="Search products"
            >
          </div>
        </div>

        <div class="category-list" id="categoryList">
          <button class="category-chip active" data-category="all">
            All Products
          </button>
        </div>

        <div class="product-grid" id="productGrid">
          <div class="catalog-message">Loading products...</div>
        </div>
      </section>

      <section class="about-section" id="about">
        <div class="shop-container about-inner">
          <span class="eyebrow">EYE-VIEW OPTICAL CLINIC</span>
          <h2>Better vision starts with the right choice.</h2>
          <p>
            Explore our collection and visit our clinic for in-person
            eye checkups and professional assistance.
          </p>
        </div>
      </section>
    </main>

    <footer class="shop-footer">
      <div class="shop-container footer-inner">
        <div class="footer-intro">
          <h2>Your vision deserves the best care.</h2>
          <p>
            Looking for eyewear that fits your style and needs?
            We're here to help! Contact us today for inquiries,
            product assistance, and a visit to our clinic.
          </p>
          <span class="footer-tagline">
            See Clearly. Look Better. Feel Confident.
          </span>
        </div>

        <div class="footer-contact">
          <h3>Get in Touch</h3>
          <a href="tel:099301255391">
            <i class="bi bi-telephone-fill"></i>
            099301255391
          </a>
          <a
            href="https://www.facebook.com/share/1HNeXzUCmM/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <i class="bi bi-facebook"></i>
            Message us on Facebook
          </a>
        </div>

        <div class="footer-visit">
          <h3>Visit Our Clinic</h3>
          <p>
            <i class="bi bi-geo-alt-fill"></i>
            Nabunturan, Davao Region, 8800
          </p>
          <p>We look forward to welcoming you!</p>
        </div>
      </div>

      <div class="footer-bottom">
        <span>
          © ${new Date().getFullYear()} Eye-View Optical Clinic.
          All rights reserved.
        </span>
      </div>
    </footer>

    <div class="overlay" id="productOverlay">
      <div class="dialog product-dialog">
        <button
          class="close-button"
          data-close="productOverlay"
          aria-label="Close"
        >&times;</button>
        <div id="productDetails"></div>
      </div>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  document.querySelector('#productSearch').addEventListener('input', event => {
    searchTerm = event.target.value.toLowerCase().trim();
    renderProducts();
  });

  document.querySelector('#categoryList').addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;

    activeCategory = button.dataset.category;

    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip === button);
    });

    renderProducts();
  });

  document.querySelector('#productGrid').addEventListener('click', event => {
    const button = event.target.closest('[data-product]');
    if (!button) return;

    showProduct(button.dataset.product);
  });

  document.querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => {
      closeOverlay(button.dataset.close);
    });
  });

  document.querySelector('#productOverlay').addEventListener('click', event => {
    if (event.target.id === 'productOverlay') {
      closeOverlay('productOverlay');
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeOverlay('productOverlay');
    }
  });
}

async function loadCatalog() {
  const grid = document.querySelector('#productGrid');

  try {
    const [productResult, categoryResult] = await Promise.all([
      supabase
        .from('customer_catalog_products')
        .select('*')
        .order('name'),

      supabase
        .from('customer_catalog_categories')
        .select('*')
        .order('name')
    ]);

    if (productResult.error) {
      throw productResult.error;
    }

    if (categoryResult.error) {
      console.error('Category loading error:', categoryResult.error);
    }

    products = productResult.data || [];
    categories = categoryResult.data || [];

    renderCategories();
    renderProducts();

  } catch (error) {
    console.error('Catalog loading error:', error);

    grid.innerHTML = `
      <div class="catalog-message">
        Unable to load products. Please refresh the page.
      </div>
    `;
  }
}

function renderCategories() {
  const list = document.querySelector('#categoryList');

  list.innerHTML = `
    <button
      class="category-chip ${activeCategory === 'all' ? 'active' : ''}"
      data-category="all"
    >
      All Products
    </button>

    ${categories.map(category => `
      <button
        class="category-chip ${activeCategory === String(category.id) ? 'active' : ''}"
        data-category="${escapeHTML(category.id)}"
      >
        ${escapeHTML(category.name)}
      </button>
    `).join('')}
  `;
}

function renderProducts() {
  const filtered = products.filter(product => {
    const matchesCategory = activeCategory === 'all' ||
      String(product.category_id) === activeCategory;

    const searchableText = [
      product.name,
      product.description,
      product.category_name,
      product.product_type
    ].join(' ').toLowerCase();

    const matchesSearch = searchableText.includes(searchTerm);

    return matchesCategory && matchesSearch;
  });

  const grid = document.querySelector('#productGrid');

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="catalog-message">
        No products found.
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(product => `
    <article class="product-card">
      <button
        type="button"
        class="product-image"
        data-product="${escapeHTML(product.id)}"
        aria-label="View ${escapeHTML(product.name)}"
      >
        ${product.image_url
          ? `
            <img
              src="${escapeHTML(product.image_url)}"
              alt="${escapeHTML(product.name)}"
              loading="lazy"
              onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"
            >
          `
          : ''
        }

        <span
          class="image-placeholder"
          style="${product.image_url ? 'display:none' : ''}"
        >
          <i class="bi bi-eyeglasses"></i>
        </span>
      </button>

      <div class="product-info">
        <span class="product-category">
          ${escapeHTML(product.category_name || product.product_type)}
        </span>

        <button
          type="button"
          class="product-name"
          data-product="${escapeHTML(product.id)}"
        >
          ${escapeHTML(product.name)}
        </button>

        <div class="product-bottom">
          <strong>${money(product.price)}</strong>

          <button
            type="button"
            class="add-button"
            data-product="${escapeHTML(product.id)}"
            aria-label="View product details"
          >
            <i class="bi bi-eye"></i>
          </button>
        </div>
      </div>
    </article>
  `).join('');
}

function showProduct(id) {
  const product = products.find(
    item => String(item.id) === String(id)
  );

  if (!product) return;

  document.querySelector('#productDetails').innerHTML = `
    <div class="detail-layout">
      <div class="detail-image">
        ${product.image_url
          ? `
            <img
              src="${escapeHTML(product.image_url)}"
              alt="${escapeHTML(product.name)}"
              onerror="this.style.display='none'"
            >
          `
          : '<i class="bi bi-eyeglasses"></i>'
        }
      </div>

      <div class="detail-info">
        <span class="eyebrow">
          ${escapeHTML(product.category_name || product.product_type)}
        </span>

        <h2>${escapeHTML(product.name)}</h2>

        <strong class="detail-price">
          ${money(product.price)}
        </strong>

        <p>
          ${escapeHTML(
            product.description ||
            'Contact our clinic for more product information.'
          )}
        </p>
      </div>
    </div>
  `;

  openOverlay('productOverlay');
}

function openOverlay(id) {
  document.getElementById(id).classList.add('show');
  document.body.classList.add('modal-open');
}

function closeOverlay(id) {
  const overlay = document.getElementById(id);
  if (!overlay) return;

  overlay.classList.remove('show');

  if (!document.querySelector('.overlay.show')) {
    document.body.classList.remove('modal-open');
  }
}

async function start() {
  renderShell();
  await loadCatalog();
}

start();
