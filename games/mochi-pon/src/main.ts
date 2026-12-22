/** 起動。 */
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('#app が見つかりません');
root.textContent = 'もちぽん！';
