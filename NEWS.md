Folio build 9

- More comments: when Folio reads Reddit's normal pages, its hidden browser now scrolls the thread and taps Reddit's "more replies" and "more comments" buttons, and waits until no new comments arrive (up to 300 comments, about 20 seconds). Before, it copied the page while only the first few comments were there.
- At the end of a thread with fewer comments than the post has, "Load more comments" asks again and keeps going for longer (up to 800 comments, about 50 seconds).
- When Reddit's data pages work, Folio now asks for up to 500 comments at once.

Tested on a computer with a pretend Reddit only; the hidden browser's scrolling only runs on the phone. Not yet tried on a phone.
