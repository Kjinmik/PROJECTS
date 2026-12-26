let ingredientes = [];

const lista = document.getElementById("lista");
const addBtn = document.getElementById("addBtn");
const multiplicarBtn = document.getElementById("multiplicarBtn");
const copiarBtn = document.getElementById("copiarBtn");
const pdfBtn = document.getElementById("pdfBtn");
const themeBtn = document.getElementById("themeBtn");

addBtn.addEventListener("click", () => {
    const nome = document.getElementById("nome").value;
    const quantidade = parseFloat(document.getElementById("quantidade").value);
    const unidade = document.getElementById("unidade").value;

    if (!nome || !quantidade) return;

    ingredientes.push({ nome, base: quantidade, unidade });
    renderizar();
});

multiplicarBtn.addEventListener("click", () => {
    const multiplicador = parseFloat(document.getElementById("multiplicador").value);
    if (!multiplicador) return;

    renderizar(multiplicador);
});

copiarBtn.addEventListener("click", () => {
    const texto = ingredientes.map(i =>
        `${i.base} ${i.unidade} de ${i.nome}`
    ).join("\n");

    navigator.clipboard.writeText(texto);
    alert("Receita copiada 💕");
});

pdfBtn.addEventListener("click", () => {
    window.print();
});

themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    document.body.classList.toggle("light");
});

function renderizar(mult = 1) {
    lista.innerHTML = "";

    ingredientes.forEach(i => {
        const li = document.createElement("li");
        li.textContent = `${(i.base * mult)} ${i.unidade} de ${i.nome}`;
        lista.appendChild(li);
    });
}
