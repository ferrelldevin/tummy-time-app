import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hasTypedText, hasUnsavedPicks, resetTypedText, watchTypedText } from "./typed-text";

function field(type = "text", value = ""): HTMLInputElement {
  const input = document.createElement("input");
  input.type = type;
  input.value = value;
  document.body.append(input);
  return input;
}

function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeEach(() => {
  watchTypedText();
});
afterEach(() => {
  resetTypedText();
  document.body.replaceChildren();
});

describe("typed text, for the update rule", () => {
  it("nothing typed: no", () => {
    field();
    expect(hasTypedText()).toBe(false);
  });

  it("a value the app filled in itself does not count", () => {
    field("date", "2026-11-10");
    expect(hasTypedText()).toBe(false);
  });

  it("text typed in a field, a PIN field or a text area counts", () => {
    const text = field();
    type(text, "AB");
    expect(hasTypedText()).toBe(true);
    type(text, "");
    expect(hasTypedText()).toBe(false);

    type(field("password"), "1");
    expect(hasTypedText()).toBe(true);
    resetTypedText();
    watchTypedText();

    const area = document.createElement("textarea");
    document.body.append(area);
    type(area, "x");
    expect(hasTypedText()).toBe(true);
  });

  it("stops counting when the field leaves the screen (saved, or another screen)", () => {
    const text = field();
    type(text, "12");
    text.remove();
    expect(hasTypedText()).toBe(false);
  });

  it("ticking a box is not typing", () => {
    const box = field("checkbox");
    box.checked = true;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    expect(hasTypedText()).toBe(false);
  });
});

/** The person picks a choice: the browser ticks it and fires "change". */
function pick(el: HTMLInputElement | HTMLSelectElement) {
  if (el instanceof HTMLInputElement) el.checked = true;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("picked answers, for the update rule", () => {
  it("nothing picked, or ticked by the app itself: no", () => {
    const box = field("radio");
    box.checked = true;
    expect(hasUnsavedPicks()).toBe(false);
  });

  /** A form that is saved with a button, like Getting started or Who is using the app. */
  function sendForm(): HTMLFormElement {
    const form = document.createElement("form");
    const send = document.createElement("button");
    send.type = "submit";
    form.append(send);
    document.body.append(form);
    return form;
  }

  it("a choice picked in a form saved by a button counts until the form leaves the screen", () => {
    // Getting started: one form, a step at a time. Step 1's choices leave, the form stays.
    const form = sendForm();
    const step1 = document.createElement("input");
    step1.type = "radio";
    form.append(step1);
    pick(step1);
    expect(hasUnsavedPicks()).toBe(true);
    step1.remove();
    expect(hasUnsavedPicks()).toBe(true);
    // Finish: the form is gone (saved, and the app moved on).
    form.remove();
    expect(hasUnsavedPicks()).toBe(false);
  });

  it("a button with no type sends its form too", () => {
    const form = document.createElement("form");
    form.append(document.createElement("button"));
    const box = document.createElement("input");
    box.type = "checkbox";
    form.append(box);
    document.body.append(form);
    pick(box);
    expect(hasUnsavedPicks()).toBe(true);
  });

  it("a choice that acts at once is not unsaved input (a lesson's quick check, a setting)", () => {
    // A quick check: a group of answers with no form. It shows its result when picked.
    const group = document.createElement("fieldset");
    const answer = document.createElement("input");
    answer.type = "radio";
    group.append(answer);
    document.body.append(group);
    pick(answer);
    // A form with no send button: nothing waits to be saved.
    const form = document.createElement("form");
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    const plain = document.createElement("button");
    plain.type = "button";
    form.append(toggle, plain);
    document.body.append(form);
    pick(toggle);
    expect(hasUnsavedPicks()).toBe(false);
  });

  it("a pick from a list in a form saved by a button counts too, and picking is not typing", () => {
    const form = sendForm();
    const list = document.createElement("select");
    list.append(new Option("a"), new Option("b"));
    form.append(list);
    pick(list);
    expect(hasUnsavedPicks()).toBe(true);
    expect(hasTypedText()).toBe(false);
  });

  it("a pick from a list outside such a form does not count", () => {
    const list = document.createElement("select");
    list.append(new Option("a"), new Option("b"));
    document.body.append(list);
    pick(list);
    expect(hasUnsavedPicks()).toBe(false);
  });
});
