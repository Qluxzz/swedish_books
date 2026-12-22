module BookList exposing (gridView, scrollableView, view)

import Book
import Html
import Html.Attributes
import Section


view : Book.LinkBuilders -> Book.ViewOptions -> List Book.Book -> List Book.Book -> List (Html.Html msg)
view links viewOptions ratedBooks unratedBooks =
    [ if List.isEmpty ratedBooks then
        Html.text ""

      else
        Section.ratedBooks
            [ gridView links viewOptions ratedBooks ]
    , if List.isEmpty unratedBooks then
        Html.text ""

      else
        Section.unratedBooks
            [ gridView links viewOptions unratedBooks ]
    ]


gridView : Book.LinkBuilders -> Book.ViewOptions -> List Book.Book -> Html.Html msg
gridView links viewOptions books =
    Html.div [ Html.Attributes.class "book-grid" ] (List.map (Book.view links viewOptions) books)


scrollableView : Book.LinkBuilders -> Book.ViewOptions -> List Book.Book -> Html.Html msg
scrollableView links viewOptions books =
    Html.div [ Html.Attributes.class "book-scroll-container" ] (List.map (Book.view links viewOptions) books)
