module RouteLinks exposing (linkBuilders)

import Book
import Route


linkBuilders : Book.LinkBuilders
linkBuilders =
    { bookUrl = \slug -> Route.toString (Route.Bok__Slug_ { slug = slug })
    , authorUrl = \id slug -> Route.toString (Route.Forfattare__Id___Namn_ { id = String.fromInt id, namn = slug })
    , yearUrl = \year -> Route.toString (Route.Ar__Tal_ { tal = String.fromInt year })
    }
